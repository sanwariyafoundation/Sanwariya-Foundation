import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MarkdownDocument } from '../../utils/markdownRender';
import { adminFetch } from './AdminApi';

interface CentralFoundationInfo {
  org_name: string;
  website_domain: string;
  contact_email: string;
  contact_phone: string;
  contact_hours: string;
  office_address: string;
  correspondence_address: string;
  pan_number: string;
  registration_number: string;
  legal_structure: string;
  legal_registration_summary: string;
  status_12a_12ab: string;
  status_80g: string;
  status_fcra: string;
  tax_exemption_verified: boolean;
  tax_exemption_note: string;
  grievance_contact: string;
  authorised_signatory: string;
  logo_url: string;
}

interface AdminDocumentItem {
  id: number;
  doc_code: string;
  slug: string;
  title: string;
  short_description: string;
  category: 'public_policy' | 'template' | 'email_template';
  content_markdown: string;
  resolved_markdown: string;
  version: string;
  status: string;
  requires_legal_review: boolean;
  public_download_allowed: boolean;
  custom_pdf_path: string;
  responsible_admin: string;
  revision_note: string;
  missing_fields: string[];
  version_count: number;
  updated_at: string;
  published_at: string | null;
}

interface DocumentVersionRow {
  id: number;
  version: string;
  title: string;
  status: string;
  edited_by: string;
  revision_note: string;
  created_at: string;
}

interface StatutoryChecklistItem {
  id: number;
  item_key: string;
  title: string;
  description: string;
  status: string;
  reference_note: string;
  expiry_date: string;
  uploaded_file_path: string;
  uploaded_original_name: string;
  is_public_approved: number;
  updated_at: string;
}

async function downloadWithBearer(apiPath: string, token: string, filename: string): Promise<void> {
  const res = await fetch(`/api/admin${apiPath}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson.error) msg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const STATUS_STYLES: Record<string, string> = {
  published: 'bg-[#EFF6FF] text-[#063582] border-[#BFDBFE]',
  approved: 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]',
  needs_legal_review: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  needs_information: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  draft: 'bg-[#F5F5F4] text-[#57534E] border-[#E7E5E4]',
  archived: 'bg-[#F5F5F4] text-[#78716C] border-[#E7E5E4]',
};

export const AdminDocumentationPanel: React.FC<{
  token: string;
  isSuperAdmin: boolean;
  onChanged: () => void;
}> = ({ token, isSuperAdmin, onChanged }) => {
  const [subTab, setSubTab] = useState<'library' | 'identity' | 'statutory'>('library');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [infoForm, setInfoForm] = useState<CentralFoundationInfo | null>(null);
  const [missingGlobal, setMissingGlobal] = useState<string[]>([]);
  const [savingInfo, setSavingInfo] = useState(false);
  const [regeneratingPdfs, setRegeneratingPdfs] = useState(false);

  const [docs, setDocs] = useState<AdminDocumentItem[]>([]);
  const [catFilter, setCatFilter] = useState<'all' | 'public_policy' | 'template' | 'email_template'>('public_policy');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [previewDoc, setPreviewDoc] = useState<AdminDocumentItem | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [editCode, setEditCode] = useState<string | null>(null);
  const [editDoc, setEditDoc] = useState<AdminDocumentItem | null>(null);
  const [editVersions, setEditVersions] = useState<DocumentVersionRow[]>([]);
  const [editForm, setEditForm] = useState({
    title: '',
    shortDescription: '',
    contentMarkdown: '',
    status: 'draft',
    revisionNote: '',
  });
  const [savingDoc, setSavingDoc] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const [checklist, setChecklist] = useState<StatutoryChecklistItem[]>([]);
  const [checklistEdits, setChecklistEdits] = useState<
    Record<number, { status: string; referenceNote: string; expiryDate: string; isPublicApproved: boolean }>
  >({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [infoRes, docsRes, statRes] = await Promise.all([
        adminFetch<{ info: CentralFoundationInfo; missingFields: string[] }>('/foundation-info', token),
        adminFetch<{ documents: AdminDocumentItem[] }>('/documents', token),
        adminFetch<{ items: StatutoryChecklistItem[] }>('/statutory-checklist', token),
      ]);
      setInfoForm(infoRes.info);
      setMissingGlobal(infoRes.missingFields || []);
      setDocs(docsRes.documents || []);
      setChecklist(statRes.items || []);

      const nextEdits: Record<
        number,
        { status: string; referenceNote: string; expiryDate: string; isPublicApproved: boolean }
      > = {};
      for (const item of statRes.items || []) {
        nextEdits[item.id] = {
          status: item.status,
          referenceNote: item.reference_note || '',
          expiryDate: item.expiry_date || '',
          isPublicApproved: item.is_public_approved === 1,
        };
      }
      setChecklistEdits(nextEdits);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load documentation data.' });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openEditor = async (code: string) => {
    setBanner(null);
    setEditCode(code);
    try {
      const res = await adminFetch<{ document: AdminDocumentItem; versions: DocumentVersionRow[] }>(
        `/documents/${encodeURIComponent(code)}`,
        token
      );
      setEditDoc(res.document);
      setEditVersions(res.versions || []);
      setEditForm({
        title: res.document.title,
        shortDescription: res.document.short_description,
        contentMarkdown: res.document.content_markdown,
        status: res.document.status,
        revisionNote: '',
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Could not open document editor.' });
      setEditCode(null);
    }
  };

  const handleSaveFoundationInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoForm) return;
    setSavingInfo(true);
    setBanner(null);
    try {
      await adminFetch('/foundation-info', token, {
        method: 'PUT',
        body: JSON.stringify({ info: infoForm }),
      });
      setBanner({ type: 'ok', text: 'Central Foundation Information saved. Dynamic document placeholders are updated.' });
      await loadAll();
      onChanged();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Could not save foundation info.' });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleRegeneratePdfs = async () => {
    setRegeneratingPdfs(true);
    setBanner(null);
    try {
      const res = await adminFetch<{ ok: boolean; regeneratedCount: number }>(
        '/documents/regenerate-pdfs',
        token,
        { method: 'POST' }
      );
      setBanner({
        type: 'ok',
        text: `Regenerated ${res.regeneratedCount} branded A4 PDFs with current Central Foundation Information.`,
      });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'PDF regeneration failed.' });
    } finally {
      setRegeneratingPdfs(false);
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDoc) return;
    setSavingDoc(true);
    setBanner(null);
    try {
      const res = await adminFetch<{ ok: boolean; version: string; status: string }>(
        `/documents/${encodeURIComponent(editDoc.doc_code)}`,
        token,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: editForm.title,
            shortDescription: editForm.shortDescription,
            contentMarkdown: editForm.contentMarkdown,
            status: editForm.status,
            revisionNote: editForm.revisionNote || 'Updated via Admin Documentation Console',
          }),
        }
      );
      setBanner({
        type: 'ok',
        text: `Saved ${editDoc.doc_code} (v${res.version} · ${res.status.replace(/_/g, ' ')}). Source & PDF synced.`,
      });
      await openEditor(editDoc.doc_code);
      await loadAll();
      onChanged();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSavingDoc(false);
    }
  };

  const handleUploadCustomPdf = async (file: File) => {
    if (!editDoc) return;
    setUploadingPdf(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await adminFetch(`/documents/${encodeURIComponent(editDoc.doc_code)}/pdf`, token, {
        method: 'POST',
        body: fd,
      });
      setBanner({ type: 'ok', text: `Uploaded custom replacement PDF for ${editDoc.doc_code}.` });
      await openEditor(editDoc.doc_code);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'PDF upload failed.' });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleRemoveCustomPdf = async () => {
    if (!editDoc) return;
    setBanner(null);
    try {
      await adminFetch(`/documents/${encodeURIComponent(editDoc.doc_code)}/pdf`, token, {
        method: 'DELETE',
      });
      setBanner({ type: 'ok', text: `Removed custom PDF override for ${editDoc.doc_code}; reverted to branded generator.` });
      await openEditor(editDoc.doc_code);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to remove custom PDF.' });
    }
  };

  const handleSaveChecklistItem = async (id: number) => {
    const edit = checklistEdits[id];
    if (!edit) return;
    setBanner(null);
    try {
      await adminFetch(`/statutory-checklist/${id}`, token, {
        method: 'PUT',
        body: JSON.stringify(edit),
      });
      setBanner({ type: 'ok', text: 'Statutory compliance checklist record updated.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleUploadStatutoryFile = async (id: number, file: File) => {
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await adminFetch(`/statutory-checklist/${id}/upload`, token, {
        method: 'POST',
        body: fd,
      });
      setBanner({ type: 'ok', text: 'Confidential statutory document uploaded to private storage.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    }
  };

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (catFilter !== 'all' && d.category !== catFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !d.doc_code.toLowerCase().includes(q) &&
          !d.title.toLowerCase().includes(q) &&
          !d.slug.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [docs, catFilter, statusFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      all: docs.length,
      public_policy: docs.filter((d) => d.category === 'public_policy').length,
      template: docs.filter((d) => d.category === 'template').length,
      email_template: docs.filter((d) => d.category === 'email_template').length,
    }),
    [docs]
  );

  if (loading && !infoForm) {
    return <p className="text-sm text-[#57534E]">Loading official documentation &amp; compliance console...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
            Official Documentation &amp; Compliance
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            Central foundation identity, 14 public policies, 13 operational templates, 11 email templates, branded A4 PDFs, and confidential statutory records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('library')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              subTab === 'library'
                ? 'bg-[#063582] text-white border-[#063582]'
                : 'bg-white text-[#57534E] border-[#E5DFD5] hover:text-[#1C1917]'
            }`}
          >
            Documents Library ({docs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('identity')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              subTab === 'identity'
                ? 'bg-[#063582] text-white border-[#063582]'
                : 'bg-white text-[#57534E] border-[#E5DFD5] hover:text-[#1C1917]'
            }`}
          >
            Central Info {missingGlobal.length > 0 ? `(${missingGlobal.length} pending)` : '✓'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('statutory')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              subTab === 'statutory'
                ? 'bg-[#063582] text-white border-[#063582]'
                : 'bg-white text-[#57534E] border-[#E5DFD5] hover:text-[#1C1917]'
            }`}
          >
            Statutory Checklist ({checklist.length})
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#063582]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: CENTRAL FOUNDATION IDENTITY */}
      {subTab === 'identity' && infoForm && (
        <form onSubmit={handleSaveFoundationInfo} className="bg-white border border-[#E5DFD5] rounded-xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F3EEE5]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                Central Foundation Identity Configuration
              </h2>
              <p className="text-xs text-[#57534E]">
                Single source of truth used across all 38 policy documents, templates, donation receipts, and generated PDFs. Leave unverified items blank rather than entering placeholders.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                disabled={regeneratingPdfs}
                onClick={() => void handleRegeneratePdfs()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D5CDBF] bg-[#FAF7F2] text-xs font-semibold text-[#1C1917] hover:bg-[#F3EEE5] shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${regeneratingPdfs ? 'animate-spin' : ''}`} />
                <span>{regeneratingPdfs ? 'Regenerating...' : 'Regenerate All 38 PDFs'}</span>
              </button>
            )}
          </div>

          {missingGlobal.length > 0 && (
            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3.5 text-xs text-[#92400E] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <div>
                <p className="font-semibold">Pending Foundation Information ({missingGlobal.length} fields)</p>
                <p className="mt-0.5">
                  Policies requiring these details cannot be published until verified entries are saved: {missingGlobal.join(', ')}.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Official Foundation Name *</label>
              <input
                type="text"
                value={infoForm.org_name}
                onChange={(e) => setInfoForm({ ...infoForm, org_name: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Website Domain (e.g. https://...)</label>
              <input
                type="text"
                placeholder="https://sanwariyafoundation.org"
                value={infoForm.website_domain}
                onChange={(e) => setInfoForm({ ...infoForm, website_domain: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Official Contact Email</label>
              <input
                type="email"
                value={infoForm.contact_email}
                onChange={(e) => setInfoForm({ ...infoForm, contact_email: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Official Contact Phone</label>
              <input
                type="text"
                value={infoForm.contact_phone}
                onChange={(e) => setInfoForm({ ...infoForm, contact_phone: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Support / Contact Hours</label>
              <input
                type="text"
                placeholder="Mon–Sat, 10:00 AM – 6:00 PM IST"
                value={infoForm.contact_hours}
                onChange={(e) => setInfoForm({ ...infoForm, contact_hours: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Legal Structure (Trust / Society / Sec 8)</label>
              <input
                type="text"
                placeholder="e.g. Public Charitable Trust / Section 8 Company"
                value={infoForm.legal_structure}
                onChange={(e) => setInfoForm({ ...infoForm, legal_structure: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-[#1C1917] mb-1">Registered Office Address</label>
              <textarea
                rows={2}
                value={infoForm.office_address}
                onChange={(e) => setInfoForm({ ...infoForm, office_address: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-[#1C1917] mb-1">Correspondence Address (if different)</label>
              <textarea
                rows={2}
                value={infoForm.correspondence_address}
                onChange={(e) => setInfoForm({ ...infoForm, correspondence_address: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Registration Number / CIN / Trust Deed Ref</label>
              <input
                type="text"
                value={infoForm.registration_number}
                onChange={(e) => setInfoForm({ ...infoForm, registration_number: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Organisation PAN <span className="text-[#92400E] font-normal">(Internal Only — Excluded from Public Policies)</span>
              </label>
              <input
                type="text"
                maxLength={10}
                value={infoForm.pan_number}
                onChange={(e) => setInfoForm({ ...infoForm, pan_number: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">12A / 12AB Status</label>
              <input
                type="text"
                value={infoForm.status_12a_12ab}
                onChange={(e) => setInfoForm({ ...infoForm, status_12a_12ab: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">80G Approval Status</label>
              <input
                type="text"
                value={infoForm.status_80g}
                onChange={(e) => setInfoForm({ ...infoForm, status_80g: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">FCRA Status</label>
              <input
                type="text"
                value={infoForm.status_fcra}
                onChange={(e) => setInfoForm({ ...infoForm, status_fcra: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Grievance Officer Name &amp; Contact</label>
              <input
                type="text"
                value={infoForm.grievance_contact}
                onChange={(e) => setInfoForm({ ...infoForm, grievance_contact: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Authorised Signatory Name &amp; Designation</label>
              <input
                type="text"
                value={infoForm.authorised_signatory}
                onChange={(e) => setInfoForm({ ...infoForm, authorised_signatory: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Public Registration Summary Line</label>
              <input
                type="text"
                value={infoForm.legal_registration_summary}
                onChange={(e) => setInfoForm({ ...infoForm, legal_registration_summary: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
            <div className="md:col-span-2 flex items-center gap-2.5 pt-1">
              <input
                id="tax_verified_chk"
                type="checkbox"
                checked={infoForm.tax_exemption_verified}
                onChange={(e) => setInfoForm({ ...infoForm, tax_exemption_verified: e.target.checked })}
                className="w-4 h-4 accent-[#063582]"
              />
              <label htmlFor="tax_verified_chk" className="text-xs font-medium text-[#1C1917]">
                Section 80G / 12AB Tax Exemption Verified (enable ONLY when active government certificate is verified)
              </label>
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-[#1C1917] mb-1">Public Receipt Disclosure Note</label>
              <textarea
                rows={2}
                value={infoForm.tax_exemption_note}
                onChange={(e) => setInfoForm({ ...infoForm, tax_exemption_note: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
              />
            </div>
          </div>

          {isSuperAdmin ? (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingInfo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#063582] text-white text-xs font-semibold hover:bg-[#04255C]"
              >
                <Save className="w-4 h-4" />
                <span>{savingInfo ? 'Saving...' : 'Save Central Foundation Info'}</span>
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#92400E]">Only Super Administrators can edit Central Foundation Info.</p>
          )}
        </form>
      )}

      {/* SUB-TAB 2: OFFICIAL DOCUMENTS LIBRARY (38) */}
      {subTab === 'library' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'public_policy', label: `Public Policies (${counts.public_policy})` },
                  { id: 'template', label: `Templates & Forms (${counts.template})` },
                  { id: 'email_template', label: `Email Templates (${counts.email_template})` },
                  { id: 'all', label: `All (${counts.all})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    catFilter === tab.id
                      ? 'bg-[#063582] text-white'
                      : 'bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="needs_legal_review">Needs Legal Review</option>
                <option value="needs_information">Needs Information</option>
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
              <input
                type="search"
                placeholder="Search code or title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg w-48"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E5DFD5] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF7F2] border-b border-[#E5DFD5] text-[#57534E]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Doc ID</th>
                    <th className="py-3 px-4 font-semibold">Title &amp; Purpose</th>
                    <th className="py-3 px-4 font-semibold">Version</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE5]">
                  {filteredDocs.map((doc) => (
                    <tr key={doc.doc_code} className="hover:bg-[#FAF7F2]/60">
                      <td className="py-3 px-4 font-mono font-semibold text-[#063582] whitespace-nowrap align-top">
                        {doc.doc_code}
                        {doc.custom_pdf_path && (
                          <span className="block mt-1 text-[10px] font-sans font-normal text-[#92400E]">
                            Custom PDF
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top max-w-md">
                        <p className="font-semibold text-[#1C1917] text-sm">{doc.title}</p>
                        <p className="text-[#57534E] mt-0.5 line-clamp-2">{doc.short_description}</p>
                        {doc.missing_fields.length > 0 && doc.status !== 'published' && (
                          <p className="mt-1 text-[11px] text-[#B45309]">
                            Missing Central Info: {doc.missing_fields.slice(0, 3).join(', ')}
                            {doc.missing_fields.length > 3 ? ` (+${doc.missing_fields.length - 3} more)` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono whitespace-nowrap align-top">
                        v{doc.version}
                        <span className="block text-[10px] text-[#78716C] font-sans">
                          {doc.version_count} rev
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${
                            STATUS_STYLES[doc.status] || STATUS_STYLES.draft
                          }`}
                        >
                          {doc.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D5CDBF] bg-white hover:bg-[#FAF7F2] text-[#1C1917]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void openEditor(doc.doc_code)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D5CDBF] bg-white hover:bg-[#FAF7F2] text-[#063582] font-medium"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void downloadWithBearer(
                                `/documents/${encodeURIComponent(doc.doc_code)}/pdf`,
                                token,
                                `${doc.doc_code}-${doc.slug}.pdf`
                              ).catch((e) =>
                                setBanner({ type: 'err', text: e instanceof Error ? e.message : 'PDF error' })
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#063582] text-white hover:bg-[#04255C]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: STATUTORY COMPLIANCE CHECKLIST (13 — CONFIDENTIAL) */}
      {subTab === 'statutory' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#063582]/30 bg-[#EFF6FF] p-4 flex items-start gap-3 text-xs text-[#063582]">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Confidential Internal Compliance Tracker</p>
              <p className="mt-0.5 leading-relaxed">
                Uploaded statutory certificates (Trust Deed, PAN, 12AB, 80G, Audits) are stored inside private server storage outside the public web root and are downloadable exclusively by authenticated Super Administrators. Do not approve public display without verifying the authentic signed certificate.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {checklist.map((item) => {
              const edit = checklistEdits[item.id] || {
                status: item.status,
                referenceNote: item.reference_note,
                expiryDate: item.expiry_date,
                isPublicApproved: item.is_public_approved === 1,
              };
              return (
                <div key={item.id} className="bg-white border border-[#E5DFD5] rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-[#063582]">
                        {item.item_key}
                      </span>
                      <h3 className="font-display text-base font-semibold text-[#1C1917]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#57534E]">{item.description}</p>
                    </div>
                    {item.uploaded_file_path && (
                      <button
                        type="button"
                        onClick={() =>
                          void downloadWithBearer(
                            `/statutory-checklist/${item.id}/download`,
                            token,
                            item.uploaded_original_name || `${item.item_key}.pdf`
                          ).catch((e) =>
                            setBanner({ type: 'err', text: e instanceof Error ? e.message : 'Download error' })
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#063582] text-xs font-semibold text-[#063582] hover:bg-[#EFF6FF] shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download ({item.uploaded_original_name || 'File'})</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#F3EEE5]">
                    <div>
                      <label className="block text-[#57534E] mb-1">Status</label>
                      <select
                        value={edit.status}
                        onChange={(e) =>
                          setChecklistEdits({
                            ...checklistEdits,
                            [item.id]: { ...edit, status: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                      >
                        <option value="pending_upload">Pending Upload</option>
                        <option value="available">Available / Uploaded</option>
                        <option value="verification_required">Verification Required</option>
                        <option value="not_applicable">Not Applicable</option>
                        <option value="expired_renewal_required">Expired / Renewal Required</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[#57534E] mb-1">Certificate / Reference Note</label>
                      <input
                        type="text"
                        placeholder="Certificate ref no. or review notes"
                        value={edit.referenceNote}
                        onChange={(e) =>
                          setChecklistEdits({
                            ...checklistEdits,
                            [item.id]: { ...edit, referenceNote: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-2 border border-[#D6CEBE] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[#57534E] mb-1">Expiry / Renewal Date</label>
                      <input
                        type="text"
                        placeholder="YYYY-MM-DD"
                        value={edit.expiryDate}
                        onChange={(e) =>
                          setChecklistEdits({
                            ...checklistEdits,
                            [item.id]: { ...edit, expiryDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-2 border border-[#D6CEBE] rounded-lg"
                      />
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-[#57534E]">
                        <input
                          type="checkbox"
                          checked={edit.isPublicApproved}
                          onChange={(e) =>
                            setChecklistEdits({
                              ...checklistEdits,
                              [item.id]: { ...edit, isPublicApproved: e.target.checked },
                            })
                          }
                          className="accent-[#063582]"
                        />
                        <span>Approved for public compliance summary (never auto-exposes confidential files)</span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5CDBF] bg-[#FAF7F2] text-xs font-medium text-[#1C1917] hover:bg-[#F3EEE5] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload PDF/Scan</span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadStatutoryFile(item.id, file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleSaveChecklistItem(item.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#063582] text-white text-xs font-semibold hover:bg-[#04255C]"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Record</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5DFD5] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5DFD5] flex items-center justify-between gap-3 bg-[#FAF7F2]">
              <div>
                <p className="font-mono text-xs text-[#063582] font-semibold">
                  {previewDoc.doc_code} · v{previewDoc.version} · {previewDoc.status.replace(/_/g, ' ').toUpperCase()}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">{previewDoc.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(previewDoc.resolved_markdown);
                    setCopiedCode(previewDoc.doc_code);
                    setTimeout(() => setCopiedCode(null), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D5CDBF] bg-white text-xs font-medium"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedCode === previewDoc.doc_code ? 'Copied' : 'Copy Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = previewDoc.doc_code;
                    setPreviewDoc(null);
                    void openEditor(code);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#063582] text-white text-xs font-semibold"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <MarkdownDocument content={previewDoc.resolved_markdown} />
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT EDITOR + VERSION HISTORY MODAL */}
      {editCode && editDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5DFD5] max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5DFD5] flex items-center justify-between gap-3 bg-[#FAF7F2]">
              <div>
                <p className="font-mono text-xs text-[#063582] font-semibold">
                  Editing {editDoc.doc_code} · Current Version v{editDoc.version}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">{editDoc.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditCode(null);
                  setEditDoc(null);
                }}
                className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {editDoc.missing_fields.length > 0 && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                  <div>
                    <p className="font-semibold">Publish Gate Active — Missing Central Info</p>
                    <p className="mt-0.5">
                      Before publishing this document, configure: <strong>{editDoc.missing_fields.join(', ')}</strong> in Central Info.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveDocument} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[#1C1917] mb-1">Document Title</label>
                    <input
                      type="text"
                      required
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">Workflow Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white text-sm"
                    >
                      <option value="draft">Draft</option>
                      <option value="needs_information">Needs Information</option>
                      <option value="needs_legal_review">Needs Legal Review</option>
                      <option value="approved" disabled={!isSuperAdmin}>
                        Approved (Super Admin)
                      </option>
                      <option value="published" disabled={!isSuperAdmin}>
                        Published on Website (Super Admin)
                      </option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">Short Summary</label>
                  <input
                    type="text"
                    value={editForm.shortDescription}
                    onChange={(e) => setEditForm({ ...editForm, shortDescription: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#1C1917]">
                      Editable Markdown Source (`/docs/sources/{editDoc.doc_code}.md`)
                    </label>
                    <span className="text-[11px] text-[#78716C]">
                      Supports placeholders like {'{{FOUNDATION_NAME}}'}, {'{{CONTACT_EMAIL}}'}, {'{{GRIEVANCE_CONTACT}}'}
                    </span>
                  </div>
                  <textarea
                    rows={14}
                    value={editForm.contentMarkdown}
                    onChange={(e) => setEditForm({ ...editForm, contentMarkdown: e.target.value })}
                    className="w-full px-3.5 py-3 border border-[#D6CEBE] rounded-lg font-mono text-xs leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[#1C1917] mb-1">Revision Note (logged in version history)</label>
                    <input
                      type="text"
                      placeholder="e.g. Updated grievance officer contact after board resolution"
                      value={editForm.revisionNote}
                      onChange={(e) => setEditForm({ ...editForm, revisionNote: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingDoc}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#063582] text-white font-semibold hover:bg-[#04255C]"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingDoc ? 'Saving & Syncing PDF...' : 'Save Revision & Sync PDF'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Custom Replacement PDF Controls */}
              <div className="rounded-xl border border-[#E5DFD5] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#063582]" />
                    <span>PDF Version Control ({editDoc.custom_pdf_path ? 'Custom Signed PDF Active' : 'Auto-Generated Branded A4 PDF Active'})</span>
                  </p>
                  <p className="text-[#57534E]">
                    Upload a signed/stamped PDF replacement or download the auto-generated A4 PDF.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void downloadWithBearer(
                        `/documents/${encodeURIComponent(editDoc.doc_code)}/pdf`,
                        token,
                        `${editDoc.doc_code}-${editDoc.slug}.pdf`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D5CDBF] bg-white font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Active PDF
                  </button>
                  <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#063582] bg-white text-[#063582] font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPdf ? 'Uploading...' : 'Upload Replacement PDF'}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadCustomPdf(f);
                      }}
                    />
                  </label>
                  {editDoc.custom_pdf_path && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveCustomPdf()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Revert Override
                    </button>
                  )}
                </div>
              </div>

              {/* Version History */}
              <div className="space-y-2">
                <h4 className="font-semibold text-xs text-[#1C1917] flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#063582]" />
                  <span>Version History ({editVersions.length})</span>
                </h4>
                <div className="border border-[#E5DFD5] rounded-lg divide-y divide-[#F3EEE5] text-xs max-h-48 overflow-y-auto">
                  {editVersions.map((ver) => (
                    <div key={ver.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold text-[#063582]">v{ver.version}</span>
                        <span className="mx-2 text-[#A8A29E]">·</span>
                        <span className="font-medium text-[#1C1917]">{ver.revision_note}</span>
                        <span className="block text-[11px] text-[#78716C]">By {ver.edited_by}</span>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DFD5] text-[10px]">
                          {ver.status.replace(/_/g, ' ')}
                        </span>
                        <span className="block text-[10px] text-[#78716C] mt-0.5">{ver.created_at}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
