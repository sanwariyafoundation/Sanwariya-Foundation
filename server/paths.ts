import fs from 'fs';
import os from 'os';
import path from 'path';

export const IS_SERVERLESS = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
);

function findExistingDir(relativeSegments: string[]): string {
  const candidates = [
    path.resolve(process.cwd(), ...relativeSegments),
    path.resolve(import.meta.dirname || process.cwd(), '..', ...relativeSegments),
    path.resolve(import.meta.dirname || process.cwd(), '..', '..', ...relativeSegments),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function ensureDir(dirPath: string): string {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

const WRITABLE_BASE = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'sanwariya')
  : process.cwd();

export const SEED_DATA_DIR = findExistingDir(['data']);
export const SEED_DB_PATH = path.join(SEED_DATA_DIR, 'sanwariya.db');

export const DATA_DIR = ensureDir(path.join(WRITABLE_BASE, 'data'));
export const DB_PATH = path.join(DATA_DIR, 'sanwariya.db');

export const FONTS_DIR = findExistingDir(['server', 'fonts']);
export const BRANDING_DIR = findExistingDir(['public', 'assets', 'branding']);
export const BRAND_EMBLEM_PATH = path.join(BRANDING_DIR, 'sanwariya-emblem.png');
export const BRAND_FULL_LOGO_PATH = path.join(BRANDING_DIR, 'sanwariya-foundation-logo.png');

export const DOCS_DIR = path.join(WRITABLE_BASE, 'docs');
export const DOC_SOURCES_DIR = ensureDir(path.join(DOCS_DIR, 'sources'));
export const DOC_PDFS_DIR = ensureDir(path.join(DOCS_DIR, 'pdfs'));

export const UPLOADS_DIR = ensureDir(path.join(WRITABLE_BASE, 'uploads'));

export const PRIVATE_UPLOADS_DIR = ensureDir(path.join(WRITABLE_BASE, 'private_uploads'));
export const PRIVATE_CUSTOM_PDF_DIR = ensureDir(path.join(PRIVATE_UPLOADS_DIR, 'custom_pdfs'));
export const PRIVATE_STATUTORY_DIR = ensureDir(path.join(PRIVATE_UPLOADS_DIR, 'statutory'));
