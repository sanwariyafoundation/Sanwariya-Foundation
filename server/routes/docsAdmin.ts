import crypto from 'crypto';
import type express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { db } from '../db.ts';
import {
  getCentralFoundationInfo,
  getMissingFieldLabels,
  resolveDocumentPlaceholders,
} from '../docsCatalog.ts';
import {
  PRIVATE_CUSTOM_PDF_DIR,
  PRIVATE_STATUTORY_DIR,
} from '../paths.ts';
import {
  buildDocumentPdfBuffer,
  writeEditableSourceFile,
  writePdfFileOnDisk,
} from '../pdfGenerator.ts';
import {
  getAllSettingsMap,
  getLiveCollectionReportVariables,
  logAudit,
  safeParseJson,
  type OfficialDocumentRow,
} from '../queries.ts';
import { getClientIp, sanitizeUrl } from '../security.ts';

const pdfUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_CUSTOM_PDF_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() === '.pdf' ? '.pdf' : '.pdf';
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf' || file.mimetype !== 'application/pdf') {
      cb(new Error('Only valid PDF files up to 10 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const STATUTORY_EXTS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);
const STATUTORY_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

const statutoryUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_STATUTORY_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!STATUTORY_EXTS.has(ext) || !STATUTORY_MIMES.has(file.mimetype)) {
      cb(new Error('Only PDF, JPG, PNG, or WebP files up to 10 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

interface AdminAuthContext {
  adminUser?: {
    id: number;
    email: string;
    fullName: string;
    permissions: string[];
  };
}

type AdminMiddleware = express.RequestHandler;
type PermissionMiddlewareFactory = (perm: string) => express.RequestHandler;

function bumpMinorVersion(ver: string): string {
  const parts = ver.split('.');
  const major = Number(parts[0]) || 1;
  const minor = Number(parts[1]) || 0;
  return `${major}.${minor + 1}`;
}

export function registerDocsAdminRoutes(
  router: express.Router,
  requireAdmin: AdminMiddleware,
  requirePermission: PermissionMiddlewareFactory
): void {
  // 1. Central Foundation Identity Configuration
  router.get('/foundation-info', requireAdmin, (_req, res) => {
    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const missing = getMissingFieldLabels(info, [
      'website_domain',
      'contact_email',
      'contact_phone',
      'office_address',
      'legal_structure',
      'registration_number',
      'grievance_contact',
      'authorised_signatory',
    ]);
    res.json({ info, missingFields: missing });
  });

  router.put('/foundation-info', requireAdmin, requirePermission('*'), async (req, res) => {
    const adminReq = req as express.Request & AdminAuthContext;
    const payload = (req.body?.info || req.body) as Record<string, unknown>;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid foundation information payload.' });
      return;
    }

    const allowedKeys = new Set([
      'org_name',
      'website_domain',
      'contact_email',
      'contact_phone',
      'contact_hours',
      'office_address',
      'correspondence_address',
      'pan_number',
      'registration_number',
      'legal_structure',
      'legal_registration_summary',
      'status_12a_12ab',
      'status_80g',
      'status_fcra',
      'tax_exemption_verified',
      'tax_exemption_note',
      'grievance_contact',
      'authorised_signatory',
    ]);

    const upsert = db.prepare(
      "INSERT INTO website_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
    );

    db.transaction(() => {
      for (const key of allowedKeys) {
        if (!(key in payload)) continue;
        let val = String(payload[key] ?? '').trim();
        if (key === 'website_domain') {
          val = val ? sanitizeUrl(val) : '';
        }
        if (key === 'pan_number') {
          val = val.toUpperCase();
        }
        if (key === 'tax_exemption_verified') {
          val = payload[key] === true || payload[key] === 'true' ? 'true' : 'false';
        }
        upsert.run(key, val);
      }
    })();

    logAudit({
      adminUserId: adminReq.adminUser?.id ?? null,
      action: 'central_foundation_info_updated',
      entityType: 'website_settings',
      details: { updatedKeys: Object.keys(payload).filter((k) => allowedKeys.has(k)) },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  // 2. List all Official Documents (Policies, Templates, Email Templates)
  router.get('/documents', requireAdmin, (_req, res) => {
    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const liveStats = getLiveCollectionReportVariables();

    const rows = db
      .prepare('SELECT * FROM official_documents ORDER BY sort_order ASC, id ASC')
      .all() as OfficialDocumentRow[];

    const versionCountsRows = db
      .prepare('SELECT document_id, COUNT(*) as c FROM document_versions GROUP BY document_id')
      .all() as Array<{ document_id: number; c: number }>;
    const countMap = new Map(versionCountsRows.map((v) => [v.document_id, v.c]));

    const documents = rows.map((doc) => {
      const reqKeys = safeParseJson<string[]>(doc.required_setting_keys_json, []);
      const missingFields = getMissingFieldLabels(info, reqKeys);
      const resolvedMarkdown = resolveDocumentPlaceholders(doc.content_markdown, info, {
        includeInternalPan: doc.category !== 'public_policy',
        dynamicStats: doc.doc_code === 'SAN-TPL-010' ? liveStats : undefined,
      });

      return {
        ...doc,
        requires_legal_review: doc.requires_legal_review === 1,
        public_download_allowed: doc.public_download_allowed === 1,
        required_setting_keys: reqKeys,
        missing_fields: missingFields,
        version_count: countMap.get(doc.id) || 1,
        resolved_markdown: resolvedMarkdown,
      };
    });

    res.json({ documents, centralInfo: info });
  });

  // 3. Single Document + Full Version History
  router.get('/documents/:code', requireAdmin, (req, res) => {
    const docCode = String(req.params.code || '').trim();
    const doc = db
      .prepare('SELECT * FROM official_documents WHERE doc_code = ?')
      .get(docCode) as OfficialDocumentRow | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const liveStats = getLiveCollectionReportVariables();
    const reqKeys = safeParseJson<string[]>(doc.required_setting_keys_json, []);
    const missingFields = getMissingFieldLabels(info, reqKeys);

    const versions = db
      .prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY id DESC')
      .all(doc.id);

    const resolvedMarkdown = resolveDocumentPlaceholders(doc.content_markdown, info, {
      includeInternalPan: doc.category !== 'public_policy',
      dynamicStats: doc.doc_code === 'SAN-TPL-010' ? liveStats : undefined,
    });

    res.json({
      document: {
        ...doc,
        requires_legal_review: doc.requires_legal_review === 1,
        public_download_allowed: doc.public_download_allowed === 1,
        required_setting_keys: reqKeys,
        missing_fields: missingFields,
        resolved_markdown: resolvedMarkdown,
      },
      versions,
    });
  });

  // 4. Edit Document / Update Status / Publish / Unpublish (with Version History Preservation)
  router.put('/documents/:code', requireAdmin, requirePermission('content'), async (req, res) => {
    const adminReq = req as express.Request & AdminAuthContext;
    const docCode = String(req.params.code || '').trim();
    const existing = db
      .prepare('SELECT * FROM official_documents WHERE doc_code = ?')
      .get(docCode) as OfficialDocumentRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const title = String(req.body?.title ?? existing.title).trim();
    const shortDescription = String(req.body?.shortDescription ?? existing.short_description).trim();
    const contentMarkdown = String(req.body?.contentMarkdown ?? existing.content_markdown);
    const nextStatus = String(req.body?.status ?? existing.status).trim();
    const revisionNote = String(req.body?.revisionNote ?? '').trim() || 'Updated by administrator';
    const explicitVersion = String(req.body?.version ?? '').trim();

    if (!title || contentMarkdown.trim().length < 20) {
      res.status(400).json({ error: 'Document title and content are required.' });
      return;
    }

    const validStatuses = [
      'draft',
      'needs_information',
      'needs_legal_review',
      'approved',
      'published',
      'archived',
    ];
    if (!validStatuses.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid document status.' });
      return;
    }

    const isSuperAdmin = adminReq.adminUser?.permissions.includes('*');
    if ((nextStatus === 'published' || nextStatus === 'approved') && !isSuperAdmin) {
      res.status(403).json({
        error: 'Only a Super Administrator can approve or publish official documents.',
      });
      return;
    }

    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const reqKeys = safeParseJson<string[]>(existing.required_setting_keys_json, []);
    const missingFields = getMissingFieldLabels(info, reqKeys);

    if (nextStatus === 'published' && missingFields.length > 0) {
      res.status(400).json({
        error: `Cannot publish "${title}" until required Central Foundation Info fields are configured: ${missingFields.join(', ')}.`,
        missingFields,
      });
      return;
    }

    const contentChanged =
      contentMarkdown !== existing.content_markdown || title !== existing.title;
    const nextVersion =
      explicitVersion || (contentChanged ? bumpMinorVersion(existing.version) : existing.version);
    const editorLabel = adminReq.adminUser
      ? `${adminReq.adminUser.fullName} (${adminReq.adminUser.email})`
      : 'Administrator';

    db.transaction(() => {
      db.prepare(
        `
        UPDATE official_documents
        SET title = ?, short_description = ?, content_markdown = ?, version = ?,
            status = ?, responsible_admin = ?, revision_note = ?,
            published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, datetime('now')) ELSE published_at END,
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(
        title,
        shortDescription,
        contentMarkdown,
        nextVersion,
        nextStatus,
        editorLabel,
        revisionNote,
        nextStatus,
        existing.id
      );

      db.prepare(
        `
        INSERT INTO document_versions (document_id, version, title, content_markdown, status, edited_by, revision_note)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `
      ).run(existing.id, nextVersion, title, contentMarkdown, nextStatus, editorLabel, revisionNote);

      // Sync legacy settings summary fields if published so homepage/settings stay consistent
      if (nextStatus === 'published') {
        const resolvedForSetting = resolveDocumentPlaceholders(contentMarkdown, info, {
          includeInternalPan: false,
        });
        if (docCode === 'SAN-POL-001') {
          db.prepare(
            "UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'privacy_policy'"
          ).run(resolvedForSetting);
        } else if (docCode === 'SAN-POL-002') {
          db.prepare(
            "UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'terms_conditions'"
          ).run(resolvedForSetting);
        } else if (docCode === 'SAN-POL-003') {
          db.prepare(
            "UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'refund_policy'"
          ).run(resolvedForSetting);
        }
      }
    })();

    // Persist editable Markdown source file and regenerate branded PDF on disk
    try {
      writeEditableSourceFile(existing.doc_code, contentMarkdown);
      const liveStats = getLiveCollectionReportVariables();
      const resolvedMd = resolveDocumentPlaceholders(contentMarkdown, info, {
        includeInternalPan: existing.category !== 'public_policy',
        dynamicStats: existing.doc_code === 'SAN-TPL-010' ? liveStats : undefined,
      });
      const pdfBuf = await buildDocumentPdfBuffer(
        {
          docCode: existing.doc_code,
          title,
          version: nextVersion,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
          markdownContent: resolvedMd,
        },
        info
      );
      writePdfFileOnDisk(existing.doc_code, pdfBuf);
    } catch (err) {
      console.error('Disk sync warning after doc edit:', err);
    }

    logAudit({
      adminUserId: adminReq.adminUser?.id ?? null,
      action: 'official_document_updated',
      entityType: 'official_documents',
      entityId: existing.doc_code,
      details: { version: nextVersion, status: nextStatus, revisionNote },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, version: nextVersion, status: nextStatus });
  });

  // 5. Upload Custom Replacement PDF for a Document
  router.post('/documents/:code/pdf', requireAdmin, requirePermission('content'), (req, res) => {
    const adminReq = req as express.Request & AdminAuthContext;
    const docCode = String(req.params.code || '').trim();
    const existing = db
      .prepare('SELECT id, doc_code FROM official_documents WHERE doc_code = ?')
      .get(docCode) as { id: number; doc_code: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    pdfUpload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'PDF upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }
      const resolved = path.resolve(req.file.path);
      if (!resolved.startsWith(PRIVATE_CUSTOM_PDF_DIR + path.sep)) {
        fs.unlinkSync(resolved);
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      db.prepare(
        "UPDATE official_documents SET custom_pdf_path = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(req.file.filename, existing.id);

      logAudit({
        adminUserId: adminReq.adminUser?.id ?? null,
        action: 'document_custom_pdf_uploaded',
        entityType: 'official_documents',
        entityId: existing.doc_code,
        details: { filename: req.file.filename, size: req.file.size },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ ok: true, filename: req.file.filename });
    });
  });

  // Remove Custom PDF Replacement (revert to live generated PDF)
  router.delete('/documents/:code/pdf', requireAdmin, requirePermission('content'), (req, res) => {
    const docCode = String(req.params.code || '').trim();
    const existing = db
      .prepare('SELECT id, custom_pdf_path FROM official_documents WHERE doc_code = ?')
      .get(docCode) as { id: number; custom_pdf_path: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (existing.custom_pdf_path) {
      const oldFile = path.resolve(PRIVATE_CUSTOM_PDF_DIR, path.basename(existing.custom_pdf_path));
      if (oldFile.startsWith(PRIVATE_CUSTOM_PDF_DIR + path.sep) && fs.existsSync(oldFile)) {
        fs.unlinkSync(oldFile);
      }
    }
    db.prepare("UPDATE official_documents SET custom_pdf_path = '', updated_at = datetime('now') WHERE id = ?").run(
      existing.id
    );
    res.json({ ok: true });
  });

  // 6. Admin Download PDF (serves all 38 documents including internal templates & emails)
  router.get('/documents/:code/pdf', requireAdmin, async (req, res) => {
    const docCode = String(req.params.code || '').trim();
    const doc = db
      .prepare('SELECT * FROM official_documents WHERE doc_code = ?')
      .get(docCode) as OfficialDocumentRow | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    if (doc.custom_pdf_path) {
      const target = path.resolve(PRIVATE_CUSTOM_PDF_DIR, path.basename(doc.custom_pdf_path));
      if (target.startsWith(PRIVATE_CUSTOM_PDF_DIR + path.sep) && fs.existsSync(target)) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${doc.doc_code}-${doc.slug}.pdf"`);
        res.sendFile(target);
        return;
      }
    }

    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const liveStats = getLiveCollectionReportVariables();
    const resolvedMd = resolveDocumentPlaceholders(doc.content_markdown, info, {
      includeInternalPan: doc.category !== 'public_policy',
      dynamicStats: doc.doc_code === 'SAN-TPL-010' ? liveStats : undefined,
    });

    const buf = await buildDocumentPdfBuffer(
      {
        docCode: doc.doc_code,
        title: doc.title,
        version: doc.version,
        status: doc.status,
        updatedAt: doc.updated_at,
        markdownContent: resolvedMd,
      },
      info
    );
    writePdfFileOnDisk(doc.doc_code, buf);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${doc.doc_code}-${doc.slug}.pdf"`);
    res.send(buf);
  });

  // 7. Regenerate All PDFs on Disk (e.g., after updating Central Foundation Info)
  router.post('/documents/regenerate-pdfs', requireAdmin, requirePermission('*'), async (_req, res) => {
    const settings = getAllSettingsMap();
    const info = getCentralFoundationInfo(settings);
    const liveStats = getLiveCollectionReportVariables();
    const docs = db
      .prepare('SELECT * FROM official_documents ORDER BY sort_order ASC')
      .all() as OfficialDocumentRow[];

    let count = 0;
    for (const d of docs) {
      const resolvedMd = resolveDocumentPlaceholders(d.content_markdown, info, {
        includeInternalPan: d.category !== 'public_policy',
        dynamicStats: d.doc_code === 'SAN-TPL-010' ? liveStats : undefined,
      });
      const buf = await buildDocumentPdfBuffer(
        {
          docCode: d.doc_code,
          title: d.title,
          version: d.version,
          status: d.status,
          updatedAt: d.updated_at,
          markdownContent: resolvedMd,
        },
        info
      );
      writePdfFileOnDisk(d.doc_code, buf);
      count++;
    }

    res.json({ ok: true, regeneratedCount: count });
  });

  // 8. Statutory Document Checklist (Confidential — Strictly Admin Only)
  router.get('/statutory-checklist', requireAdmin, (_req, res) => {
    const items = db
      .prepare('SELECT * FROM statutory_checklist ORDER BY sort_order ASC, id ASC')
      .all();
    res.json({ items });
  });

  router.put('/statutory-checklist/:id', requireAdmin, requirePermission('*'), (req, res) => {
    const adminReq = req as express.Request & AdminAuthContext;
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    const referenceNote = String(req.body?.referenceNote || '').trim();
    const expiryDate = String(req.body?.expiryDate || '').trim();
    const isPublicApproved = req.body?.isPublicApproved ? 1 : 0;

    const valid = [
      'available',
      'pending_upload',
      'verification_required',
      'not_applicable',
      'expired_renewal_required',
    ];
    if (!valid.includes(status)) {
      res.status(400).json({ error: 'Invalid statutory checklist status.' });
      return;
    }

    db.prepare(
      `
      UPDATE statutory_checklist
      SET status = ?, reference_note = ?, expiry_date = ?, is_public_approved = ?, updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(status, referenceNote, expiryDate, isPublicApproved, id);

    logAudit({
      adminUserId: adminReq.adminUser?.id ?? null,
      action: 'statutory_checklist_updated',
      entityType: 'statutory_checklist',
      entityId: id,
      details: { status, isPublicApproved },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  router.post(
    '/statutory-checklist/:id/upload',
    requireAdmin,
    requirePermission('*'),
    (req, res) => {
      const adminReq = req as express.Request & AdminAuthContext;
      const id = Number(req.params.id);
      const item = db.prepare('SELECT id, item_key FROM statutory_checklist WHERE id = ?').get(id) as
        | { id: number; item_key: string }
        | undefined;
      if (!item) {
        res.status(404).json({ error: 'Checklist item not found.' });
        return;
      }

      statutoryUpload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'File upload failed.' });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'No file selected.' });
          return;
        }
        const resolved = path.resolve(req.file.path);
        if (!resolved.startsWith(PRIVATE_STATUTORY_DIR + path.sep)) {
          fs.unlinkSync(resolved);
          res.status(400).json({ error: 'Invalid upload path.' });
          return;
        }

        db.prepare(
          `
          UPDATE statutory_checklist
          SET uploaded_file_path = ?, uploaded_original_name = ?, status = 'available', updated_at = datetime('now')
          WHERE id = ?
        `
        ).run(req.file.filename, req.file.originalname.slice(0, 140), id);

        logAudit({
          adminUserId: adminReq.adminUser?.id ?? null,
          action: 'statutory_document_uploaded',
          entityType: 'statutory_checklist',
          entityId: item.item_key,
          details: { filename: req.file.filename, size: req.file.size },
          ipAddress: getClientIp(req),
        });

        res.status(201).json({
          ok: true,
          filename: req.file.filename,
          originalName: req.file.originalname,
        });
      });
    }
  );

  router.get(
    '/statutory-checklist/:id/download',
    requireAdmin,
    requirePermission('*'),
    (req, res) => {
      const id = Number(req.params.id);
      const item = db
        .prepare('SELECT uploaded_file_path, uploaded_original_name FROM statutory_checklist WHERE id = ?')
        .get(id) as { uploaded_file_path: string; uploaded_original_name: string } | undefined;

      if (!item || !item.uploaded_file_path) {
        res.status(404).json({ error: 'No uploaded file found for this statutory record.' });
        return;
      }

      const target = path.resolve(PRIVATE_STATUTORY_DIR, path.basename(item.uploaded_file_path));
      if (!target.startsWith(PRIVATE_STATUTORY_DIR + path.sep) || !fs.existsSync(target)) {
        res.status(404).json({ error: 'File unavailable.' });
        return;
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${(item.uploaded_original_name || item.uploaded_file_path).replace(/[^A-Za-z0-9._-]/g, '_')}"`
      );
      res.sendFile(target);
    }
  );
}
