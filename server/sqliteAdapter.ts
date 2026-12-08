import fs from 'fs';
import path from 'path';

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface SqliteStatement {
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  run: (...params: unknown[]) => RunResult;
}

export interface SqliteCompatDatabase {
  prepare: (sql: string) => SqliteStatement;
  exec: (sql: string) => this;
  pragma: (statement: string) => unknown;
  transaction: <TArgs extends unknown[], TResult>(
    fn: (...args: TArgs) => TResult
  ) => (...args: TArgs) => TResult;
  persist: () => void;
  close: () => void;
}

type SqlJsBindValue = string | number | Uint8Array | null;

interface SqlJsStatement {
  bind: (params?: SqlJsBindValue[]) => boolean;
  step: () => boolean;
  getAsObject: () => Record<string, unknown>;
  free: () => boolean;
}

interface SqlJsDatabase {
  prepare: (sql: string) => SqlJsStatement;
  exec: (sql: string) => Array<{ columns: string[]; values: unknown[][] }>;
  getRowsModified: () => number;
  export: () => Uint8Array;
  close: () => void;
}

interface SqlJsStatic {
  Database: new (data?: ArrayLike<number> | Buffer | null) => SqlJsDatabase;
}

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

async function loadSqlJsStatic(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      // Load inline-WASM build so no external .wasm file resolution is needed in serverless/bundlers
      const mod = (await import('sql.js/dist/sql-wasm-inline.js')) as {
        default?: (cfg?: Record<string, unknown>) => Promise<SqlJsStatic>;
      } & ((cfg?: Record<string, unknown>) => Promise<SqlJsStatic>);
      const initFn = typeof mod.default === 'function' ? mod.default : mod;
      return initFn();
    })();
  }
  return sqlJsPromise;
}

function normalizeParams(args: unknown[]): SqlJsBindValue[] {
  const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
  return flat.map((val) => {
    if (val === undefined || val === null) return null;
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (typeof val === 'number' || typeof val === 'string') return val;
    if (val instanceof Uint8Array) return val;
    if (Buffer.isBuffer(val)) return new Uint8Array(val);
    return String(val);
  });
}

function isReadOnlyQuery(sql: string): boolean {
  const trimmed = sql.trimStart().toUpperCase();
  return trimmed.startsWith('SELECT') || trimmed.startsWith('WITH') || trimmed.startsWith('EXPLAIN');
}

export async function openSqlJsDatabase(dbPath: string): Promise<SqliteCompatDatabase> {
  const SQL = await loadSqlJsStatic();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const initialBytes = fs.existsSync(dbPath) ? fs.readFileSync(dbPath) : null;
  const rawDb = initialBytes && initialBytes.length > 0
    ? new SQL.Database(initialBytes)
    : new SQL.Database();

  let txDepth = 0;

  const persist = (): void => {
    const exported = Buffer.from(rawDb.export());
    const tmpPath = `${dbPath}.tmp.${process.pid}`;
    try {
      fs.writeFileSync(tmpPath, exported);
      fs.renameSync(tmpPath, dbPath);
    } catch {
      fs.writeFileSync(dbPath, exported);
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  };

  const getLastInsertRowId = (): number => {
    const res = rawDb.exec('SELECT last_insert_rowid() AS id');
    const val = res[0]?.values?.[0]?.[0];
    return typeof val === 'number' ? val : Number(val || 0);
  };

  const compat: SqliteCompatDatabase = {
    prepare(sql: string): SqliteStatement {
      return {
        get(...params: unknown[]): unknown {
          const stmt = rawDb.prepare(sql);
          try {
            const bound = normalizeParams(params);
            if (bound.length > 0) stmt.bind(bound);
            if (!stmt.step()) return undefined;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },
        all(...params: unknown[]): unknown[] {
          const stmt = rawDb.prepare(sql);
          try {
            const bound = normalizeParams(params);
            if (bound.length > 0) stmt.bind(bound);
            const rows: Record<string, unknown>[] = [];
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },
        run(...params: unknown[]): RunResult {
          const stmt = rawDb.prepare(sql);
          try {
            const bound = normalizeParams(params);
            if (bound.length > 0) stmt.bind(bound);
            stmt.step();
          } finally {
            stmt.free();
          }
          const changes = rawDb.getRowsModified();
          const lastInsertRowid = getLastInsertRowId();
          if (txDepth === 0 && !isReadOnlyQuery(sql)) {
            persist();
          }
          return { changes, lastInsertRowid };
        },
      };
    },

    exec(sql: string): SqliteCompatDatabase {
      rawDb.exec(sql);
      if (txDepth === 0 && !isReadOnlyQuery(sql)) {
        persist();
      }
      return compat;
    },

    pragma(statement: string): unknown {
      const normalized = statement.trim().toLowerCase();
      if (normalized.startsWith('journal_mode')) {
        return [{ journal_mode: 'memory' }];
      }
      if (normalized.startsWith('wal_checkpoint')) {
        persist();
        return [{ busy: 0, log: 0, checkpointed: 0 }];
      }
      const res = rawDb.exec(`PRAGMA ${statement}`);
      if (!res || res.length === 0) return [];
      const { columns, values } = res[0];
      return values.map((row) => {
        const obj: Record<string, unknown> = {};
        columns.forEach((col, i) => {
          obj[col] = row[i];
        });
        return obj;
      });
    },

    transaction<TArgs extends unknown[], TResult>(
      fn: (...args: TArgs) => TResult
    ): (...args: TArgs) => TResult {
      return (...args: TArgs): TResult => {
        const isRoot = txDepth === 0;
        const savepointName = `sp_${txDepth}`;
        if (isRoot) {
          rawDb.exec('BEGIN');
        } else {
          rawDb.exec(`SAVEPOINT ${savepointName}`);
        }
        txDepth += 1;
        try {
          const result = fn(...args);
          txDepth -= 1;
          if (isRoot) {
            rawDb.exec('COMMIT');
            persist();
          } else {
            rawDb.exec(`RELEASE SAVEPOINT ${savepointName}`);
          }
          return result;
        } catch (err) {
          txDepth -= 1;
          try {
            if (isRoot) {
              rawDb.exec('ROLLBACK');
            } else {
              rawDb.exec(`ROLLBACK TO SAVEPOINT ${savepointName}`);
              rawDb.exec(`RELEASE SAVEPOINT ${savepointName}`);
            }
          } catch {
            // Ignore rollback errors
          }
          throw err;
        }
      };
    },

    persist,
    close(): void {
      rawDb.close();
    },
  };

  return compat;
}
