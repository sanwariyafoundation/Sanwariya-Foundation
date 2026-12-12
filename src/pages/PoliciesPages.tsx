import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import type { PublicPolicyDoc } from '../types';
import { formatDateShort } from '../utils/format';
import { MarkdownDocument } from '../utils/markdownRender';

function getStatusMeta(status: string, lang: 'en' | 'hi') {
  if (status === 'published') {
    return {
      label: lang === 'hi' ? 'प्रकाशित नीति' : 'Published',
      cls: 'text-[#145C43]',
    };
  }
  if (status === 'needs_information') {
    return {
      label: lang === 'hi' ? 'अप्रकाशित ड्राफ्ट (जानकारी लंबित)' : 'Unpublished Draft · Info Needed',
      cls: 'text-[#92400E]',
    };
  }
  if (status === 'needs_legal_review') {
    return {
      label: lang === 'hi' ? 'ड्राफ्ट · कानूनी समीक्षा शेष' : 'Draft · Legal Review Required',
      cls: 'text-[#92400E]',
    };
  }
  return {
    label: lang === 'hi' ? 'प्रारूप (ड्राफ्ट)' : 'Draft',
    cls: 'text-[#485951]',
  };
}

export const PoliciesDirectoryPage: React.FC = () => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const [docs, setDocs] = useState<PublicPolicyDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadPolicies = async () => {
      try {
        const r = await fetch('/api/public/policies');
        const ct = r.headers.get('content-type') || '';
        if (r.ok && ct.includes('application/json')) {
          const json = (await r.json()) as { policies?: PublicPolicyDoc[] };
          if (active) setDocs(json.policies || []);
          return;
        }
      } catch {
        // Fall back to static policies snapshot
      }
      try {
        const staticRes = await fetch('/data/policies.json');
        if (!staticRes.ok) throw new Error('Could not load policies.');
        const json = (await staticRes.json()) as { policies?: PublicPolicyDoc[] };
        if (active) setDocs(json.policies || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load policies.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPolicies().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const publicPolicies = docs.filter((d) => d.category === 'public_policy');
  const downloadableForms = docs.filter(
    (d) => d.category !== 'public_policy' && d.public_download_allowed
  );
  const anyDrafts = docs.some((d) => !d.is_published);

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-2 max-w-3xl">
          <p className="section-kicker">{t.footer.legalPolicies}</p>
          <h1 className="heading-page">
            {lang === 'hi'
              ? 'संस्था की नीतियां, नियम एवं सार्वजनिक प्रपत्र'
              : 'Foundation Policies, Governance & Public Forms'}
          </h1>
          <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
            {lang === 'hi'
              ? 'साँवरिया फाउंडेशन की सभी सार्वजनिक नीतियां, पारदर्शिता नियम और स्वयंसेवक/सहमति प्रपत्र यहाँ पढ़ने और पीडीएफ (PDF) में डाउनलोड करने के लिए उपलब्ध हैं।'
              : 'Read and download official Sanwariya Foundation policies, donor safeguards, grievance procedures, and public volunteer/consent forms.'}
          </p>
        </div>
      </section>

      <section className="py-7 sm:py-10">
        <div className="container-site space-y-8">
          {anyDrafts && (
            <div className="rounded-2xl border border-[#F59E0B]/50 bg-[#FFFBEB] p-4 sm:p-5 flex items-start gap-3 text-sm text-[#92400E]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309]" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {lang === 'hi'
                    ? 'प्रारूप एवं कानूनी समीक्षा सूचना'
                    : 'Draft & Legal Review Notice'}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed">
                  {lang === 'hi'
                    ? 'नीचे दिखाए गए नीति दस्तावेज़ संस्था के आधिकारिक प्रारूप (Draft) हैं। संस्था प्रशासन द्वारा आवश्यक विवरण भरने और योग्य कानूनी/चार्टर्ड अकाउंटेंट समीक्षा के बाद ही इन्हें अंतिम रूप से प्रकाशित (Published) चिह्नित किया जाएगा।'
                    : 'Documents marked as Draft / Legal Review Required are working foundation policy drafts. They are transparently displayed for review and become final published policies only after foundation details are confirmed and qualified legal review is completed via the Admin Console.'}
                </p>
              </div>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[#485951]">Loading foundation policies...</p>
          ) : error ? (
            <div className="card-surface p-6 text-sm text-[#B91C1C]">{error}</div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-semibold text-[#17241E]">
                    {lang === 'hi' ? 'सार्वजनिक नीतियां (14)' : `Public Policies (${publicPolicies.length})`}
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {publicPolicies.map((doc) => {
                    const statusMeta = getStatusMeta(doc.status, lang);
                    return (
                      <article
                        key={doc.doc_code}
                        className="card-surface p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-[#145C43]">
                              {doc.doc_code} · v{doc.version}
                            </span>
                            <span aria-hidden="true" className="text-[#9AB0A2]">·</span>
                            <span className={`font-medium ${statusMeta.cls}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-semibold text-[#17241E]">
                            <a
                              href={`/${doc.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(`/${doc.slug}`);
                              }}
                              className="hover:text-[#145C43] transition-colors"
                            >
                              {doc.title}
                            </a>
                          </h3>
                          <p className="text-xs sm:text-sm text-[#485951] leading-relaxed">
                            {doc.short_description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#EAF3EC] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                          <span className="text-[#5B6D64]">
                            {lang === 'hi' ? 'अद्यतन:' : 'Updated:'} {formatDateShort(doc.updated_at)}
                          </span>
                          <div className="flex items-center gap-2">
                            <a
                              href={`/${doc.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(`/${doc.slug}`);
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE6DF] bg-white text-[#17241E] font-medium hover:bg-[#F4F8F5]"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'पढ़ें' : 'Read Policy'}</span>
                            </a>
                            <a
                              href={`/api/public/policies/${encodeURIComponent(doc.slug)}/pdf`}
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#145C43] text-white font-medium hover:bg-[#0F4733]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {downloadableForms.length > 0 && (
                <div className="space-y-4 pt-4">
                  <h2 className="font-display text-xl font-semibold text-[#17241E]">
                    {lang === 'hi'
                      ? 'डाउनलोड करने योग्य सार्वजनिक प्रपत्र एवं सहमति फॉर्म'
                      : 'Publicly Downloadable Volunteer & Consent Forms'}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {downloadableForms.map((doc) => (
                      <article
                        key={doc.doc_code}
                        className="card-surface p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <p className="font-mono text-xs font-semibold text-[#145C43]">
                            {doc.doc_code} · v{doc.version}
                          </p>
                          <h3 className="font-display text-base font-semibold text-[#17241E]">
                            {doc.title}
                          </h3>
                          <p className="text-xs text-[#485951] leading-relaxed">
                            {doc.short_description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 pt-3 border-t border-[#EAF3EC]">
                          <a
                            href={`/${doc.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/${doc.slug}`);
                            }}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE6DF] text-xs font-medium text-[#17241E] hover:bg-[#F4F8F5]"
                          >
                            {lang === 'hi' ? 'देखें' : 'View'}
                          </a>
                          <a
                            href={`/api/public/policies/${encodeURIComponent(doc.slug)}/pdf`}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#145C43] text-white text-xs font-medium hover:bg-[#0F4733]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'पीडीएफ डाउनलोड करें' : 'Download PDF'}</span>
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export const PolicyDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const [policy, setPolicy] = useState<PublicPolicyDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const loadPolicy = async () => {
      try {
        const r = await fetch(`/api/public/policies/${encodeURIComponent(slug)}`);
        const ct = r.headers.get('content-type') || '';
        if (r.ok && ct.includes('application/json')) {
          const json = (await r.json()) as { policy?: PublicPolicyDoc };
          if (json.policy) {
            if (active) setPolicy(json.policy);
            return;
          }
        }
      } catch {
        // Fall back to static policies snapshot
      }
      try {
        const staticRes = await fetch('/data/policies.json');
        if (!staticRes.ok) throw new Error('Policy not found.');
        const json = (await staticRes.json()) as { policies?: PublicPolicyDoc[] };
        const matched = (json.policies || []).find((p) => p.slug === slug);
        if (!matched) throw new Error('Policy not found.');
        if (active) setPolicy(matched);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load policy.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPolicy().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="container-site py-16 text-sm text-[#485951]">
        {lang === 'hi' ? 'दस्तावेज़ लोड हो रहा है...' : 'Loading document...'}
      </div>
    );
  }

  if (error || !policy) {
    return (
      <div className="container-site py-16 text-center space-y-4">
        <h1 className="heading-section">
          {lang === 'hi' ? 'दस्तावेज़ नहीं मिला' : 'Document Not Found'}
        </h1>
        <p className="text-sm text-[#485951]">{error}</p>
        <button type="button" onClick={() => navigate('/policies')} className="btn-primary">
          {t.trust.links.allPolicies}
        </button>
      </div>
    );
  }

  const statusMeta = getStatusMeta(policy.status, lang);

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10 print:border-none">
        <div className="container-site space-y-4 max-w-4xl">
          <button
            type="button"
            onClick={() => navigate('/policies')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#145C43] hover:underline min-h-[40px] print:hidden cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'सभी नीतियों पर वापस जाएं' : 'Back to All Policies'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#145C43]">
              {policy.doc_code} · v{policy.version}
            </span>
            <span aria-hidden="true" className="text-[#9AB0A2]">·</span>
            <span className={`font-medium ${statusMeta.cls}`}>
              {statusMeta.label}
            </span>
            <span aria-hidden="true" className="text-[#9AB0A2]">·</span>
            <span className="text-[#5B6D64]">
              {lang === 'hi' ? 'अद्यतन:' : 'Last Updated:'} {formatDateShort(policy.updated_at)}
            </span>
          </div>

          <h1 className="heading-page">{policy.title}</h1>
          {policy.short_description && (
            <p className="text-sm sm:text-base text-[#485951] max-w-2xl">{policy.short_description}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1 print:hidden">
            <a
              href={`/api/public/policies/${encodeURIComponent(policy.slug)}/pdf`}
              className="btn-primary !min-h-[44px] !py-2 !px-4 !text-xs sm:!text-sm"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'hi' ? 'ब्रांडेड पीडीएफ डाउनलोड करें' : 'Download Official PDF'}</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary !min-h-[44px] !py-2 !px-4 !text-xs sm:!text-sm"
            >
              <Printer className="w-4 h-4" />
              <span>{lang === 'hi' ? 'प्रिंट करें' : 'Print Page'}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-10">
        <div className="container-site max-w-4xl space-y-6">
          {!policy.is_published && (
            <div className="rounded-2xl border border-[#F59E0B]/60 bg-[#FFFBEB] p-4 sm:p-5 text-sm text-[#92400E] space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309]" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {lang === 'hi'
                      ? 'यह दस्तावेज़ अभी एक अप्रकाशित प्रारूप (Unpublished Draft) है'
                      : 'Unpublished Draft — Pending Organisational Verification & Legal Review'}
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed">
                    {lang === 'hi'
                      ? 'यह प्रारूप पारदर्शिता के लिए उपलब्ध कराया गया है, लेकिन संस्था प्रशासन की अंतिम स्वीकृति और योग्य कानूनी समीक्षा के बाद ही इसे कानूनी रूप से प्रभावी माना जाएगा।'
                      : 'This document is provided as an organisational draft for transparency. It must be completed with verified foundation records and reviewed by qualified legal/compliance counsel before formal publication.'}
                  </p>
                </div>
              </div>
              {policy.missing_fields.length > 0 && (
                <p className="text-xs bg-white/80 border border-[#FDE68A] rounded-xl px-3 py-2">
                  <strong>Pending Central Foundation Details:</strong> {policy.missing_fields.join(', ')}
                </p>
              )}
            </div>
          )}

          {policy.is_published && (
            <div className="rounded-2xl border border-[#BFD3C4] bg-[#EAF3EC] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#145C43]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Approved & published by Sanwariya Foundation Administration (v{policy.version}).
              </span>
            </div>
          )}

          <div className="card-surface p-5 sm:p-8">
            <MarkdownDocument content={policy.resolved_markdown} />
          </div>

          {policy.slug === 'volunteer-policy' && (
            <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#145C43] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-[#17241E]">
                    Related Public Volunteer Forms (PDF)
                  </p>
                  <p className="text-xs text-[#485951]">
                    Download the printable Volunteer Application Form or Volunteer Code of Conduct Acknowledgement.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/public/policies/volunteer-application-form/pdf"
                  className="btn-secondary !min-h-[42px] !py-2 !px-3 !text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Application PDF
                </a>
                <a
                  href="/api/public/policies/volunteer-conduct-acknowledgement/pdf"
                  className="btn-secondary !min-h-[42px] !py-2 !px-3 !text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Code of Conduct PDF
                </a>
              </div>
            </div>
          )}

          {policy.slug === 'photo-consent' && (
            <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#145C43] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-[#17241E]">
                    Printable Photo & Video Consent Form (PDF)
                  </p>
                  <p className="text-xs text-[#485951]">
                    Bilingual English/Hindi consent form for community field events.
                  </p>
                </div>
              </div>
              <a
                href="/api/public/policies/photo-video-consent-form/pdf"
                className="btn-primary !min-h-[44px] !py-2 !px-4 !text-xs shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Download Consent Form PDF
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
