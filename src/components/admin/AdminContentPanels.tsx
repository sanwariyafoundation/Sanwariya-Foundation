import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Eye, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  CauseItem,
  DonationTier,
  FaqItem,
  GalleryItem,
  HeroSlide,
  ImpactMetric,
  ImpactStoryItem,
  TestimonialItem,
  TrustBadgeSetting,
} from '../../types';
import { formatDateShort } from '../../utils/format';
import { BrandMark } from '../BrandMark';
import { adminFetch, uploadAdminImage } from './AdminApi';

export const AdminGalleryView: React.FC<{ token: string; onChanged: () => void }> = ({
  token,
  onChanged,
}) => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Field Distribution',
    mediaType: 'image' as 'image' | 'video',
    mediaUrl: '',
    sortOrder: 0,
    isPublished: true,
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: GalleryItem[] }>('/gallery', token);
    setItems(res.items);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (file: File) => {
    setError(null);
    try {
      const url = await uploadAdminImage(file, token);
      setForm((f) => ({ ...f, mediaUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await adminFetch('/gallery', token, { method: 'POST', body: JSON.stringify(form) });
      setForm({
        title: '',
        description: '',
        category: 'Field Distribution',
        mediaType: 'image',
        mediaUrl: '',
        sortOrder: 0,
        isPublished: true,
      });
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save gallery item.');
    }
  };

  const togglePublish = async (item: GalleryItem) => {
    await adminFetch(`/gallery/${item.id}`, token, {
      method: 'PUT',
      body: JSON.stringify({
        title: item.title,
        description: item.description,
        category: item.category,
        mediaUrl: item.media_url,
        sortOrder: item.sort_order,
        isPublished: item.is_published !== 1,
      }),
    });
    await load();
    onChanged();
  };

  const handleDelete = async (id: number) => {
    await adminFetch(`/gallery/${id}`, token, { method: 'DELETE' });
    await load();
    onChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Gallery Manager</h1>
        <p className="text-xs text-[#525B56]">
          Upload verified field photographs (JPG, PNG, WebP up to 5 MB) or add video URLs.
        </p>
      </div>

      <form onSubmit={handleAdd} className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#242B27]">Add Media Item</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Category</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Upload Image or Paste URL *</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={form.mediaUrl}
                onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                placeholder="/uploads/... or https://..."
                className="flex-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6]">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload(f);
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>
        </div>
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg">
          Save Gallery Item
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.id} className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
            <img
              src={item.media_url}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover bg-[#E8F0E9]"
            />
            <div className="p-4 space-y-2">
              <p className="text-xs text-[#78716C]">{item.category}</p>
              <h3 className="font-semibold text-sm text-[#242B27]">{item.title}</h3>
              <div className="flex items-center justify-between pt-2 border-t border-[#E4ECE6] text-xs">
                <button
                  type="button"
                  onClick={() => void togglePublish(item)}
                  className="text-[#145C43] font-medium hover:underline"
                >
                  {item.is_published ? 'Published (Hide)' : 'Hidden (Publish)'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="text-[#DC2626] inline-flex items-center gap-1 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminTestimonialsView: React.FC<{ token: string; onChanged: () => void }> = ({
  token,
  onChanged,
}) => {
  const [items, setItems] = useState<TestimonialItem[]>([]);
  const [form, setForm] = useState({ authorName: '', location: '', quote: '', isApproved: true });

  const load = useCallback(async () => {
    const res = await adminFetch<{ testimonials: TestimonialItem[] }>('/testimonials', token);
    setItems(res.testimonials);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminFetch('/testimonials', token, { method: 'POST', body: JSON.stringify(form) });
    setForm({ authorName: '', location: '', quote: '', isApproved: true });
    await load();
    onChanged();
  };

  const toggleApprove = async (item: TestimonialItem) => {
    await adminFetch(`/testimonials/${item.id}`, token, {
      method: 'PUT',
      body: JSON.stringify({
        authorName: item.author_name,
        location: item.location,
        quote: item.quote,
        photoUrl: item.photo_url,
        isApproved: item.is_approved !== 1,
      }),
    });
    await load();
    onChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Testimonials</h1>
        <p className="text-xs text-[#525B56]">
          Only genuine, consented, administrator-approved testimonials appear on the public website.
        </p>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Full Name *"
            value={form.authorName}
            onChange={(e) => setForm({ ...form, authorName: e.target.value })}
            className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
          />
          <input
            type="text"
            placeholder="City / Location (with consent)"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
          />
        </div>
        <textarea
          rows={3}
          required
          placeholder="Genuine testimonial statement *"
          value={form.quote}
          onChange={(e) => setForm({ ...form, quote: e.target.value })}
          className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
        />
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.isApproved}
            onChange={(e) => setForm({ ...form, isApproved: e.target.checked })}
            className="accent-[#145C43]"
          />
          Approved for public display
        </label>
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg">
          Add Testimonial
        </button>
      </form>

      <div className="space-y-3">
        {items.map((t) => (
          <div key={t.id} className="bg-white border border-[#D5DFD8] rounded-xl p-4 flex justify-between gap-4">
            <div>
              <p className="text-sm text-[#242B27] italic">“{t.quote}”</p>
              <p className="text-xs text-[#525B56] mt-1">
                {t.author_name} {t.location ? `· ${t.location}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs shrink-0">
              <button
                type="button"
                onClick={() => void toggleApprove(t)}
                className="text-[#145C43] font-medium hover:underline"
              >
                {t.is_approved ? 'Approved (Hide)' : 'Approve'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/testimonials/${t.id}`, token, { method: 'DELETE' });
                  await load();
                  onChanged();
                }}
                className="text-[#DC2626] hover:underline"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminContentAndImpactView: React.FC<{ token: string; onChanged: () => void }> = ({
  token,
  onChanged,
}) => {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [metrics, setMetrics] = useState<ImpactMetric[]>([]);
  const [tiers, setTiers] = useState<DonationTier[]>([]);
  const [causes, setCauses] = useState<CauseItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [stories, setStories] = useState<ImpactStoryItem[]>([]);
  const [newStory, setNewStory] = useState({
    title: '',
    programName: 'Food & Nutrition Support',
    location: '',
    summary: '',
    imageUrl: '',
    consentVerified: false,
    isPublished: true,
  });
  const [storyError, setStoryError] = useState<string | null>(null);
  const [newFaq, setNewFaq] = useState({ question: '', answer: '', category: 'General' });
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [previewSlide, setPreviewSlide] = useState<HeroSlide | null>(null);
  const [slideError, setSlideError] = useState<string | null>(null);
  const [newSlide, setNewSlide] = useState({
    heading: '',
    description: '',
    imageUrl: '',
    primaryCtaLabel: 'Donate Now',
    primaryCtaUrl: '/donate',
    secondaryCtaLabel: 'Explore Our Work',
    secondaryCtaUrl: '/campaigns',
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [s, m, t, c, f, st] = await Promise.all([
      adminFetch<{ slides: HeroSlide[] }>('/hero-slides', token),
      adminFetch<{ metrics: ImpactMetric[] }>('/impact-metrics', token),
      adminFetch<{ tiers: DonationTier[] }>('/donation-tiers', token),
      adminFetch<{ causes: CauseItem[] }>('/causes', token),
      adminFetch<{ faqs: FaqItem[] }>('/faqs', token),
      adminFetch<{ stories: ImpactStoryItem[] }>('/impact-stories', token),
    ]);
    setSlides(s.slides);
    setMetrics(m.metrics);
    setTiers(t.tiers);
    setCauses(c.causes);
    setFaqs(f.faqs);
    setStories(st.stories || []);
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setSavedNotice(msg);
    onChanged();
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#242B27]">
            Website Content, Impact & FAQs
          </h1>
          <p className="text-xs text-[#525B56]">
            Edit hero carousel slides, impact figures, donation examples, causes, and FAQs.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#145C43] bg-[#E8F0E9] border border-[#C7DDD1] px-3 py-1.5 rounded-lg">
            <CheckCircle2 className="w-4 h-4" /> {savedNotice}
          </span>
        )}
      </div>

      {/* Hero Slides */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#242B27]">
              Hero Carousel Slides ({slides.length})
            </h2>
            <p className="text-xs text-[#525B56]">
              Manage homepage hero slides: edit copy, replace or upload images, update button links, reorder, preview, or toggle visibility.
            </p>
          </div>
        </div>

        {slideError && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
            {slideError}
          </p>
        )}

        {previewSlide && (
          <div className="border border-[#C7DDD1] bg-[#F8F6EF] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#145C43]">
                Live Hero Slide Preview ({previewSlide.is_active ? 'Active' : 'Disabled'})
              </span>
              <button
                type="button"
                onClick={() => setPreviewSlide(null)}
                className="text-xs text-[#525B56] hover:text-[#242B27] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Close Preview
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-5 space-y-2">
                <p className="font-display text-lg font-semibold text-[#242B27] leading-snug">
                  {previewSlide.heading || 'Slide Heading'}
                </p>
                <p className="text-xs text-[#525B56] leading-relaxed">
                  {previewSlide.description || 'Supporting description'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="px-3 py-1.5 rounded-lg bg-[#145C43] text-white text-xs font-semibold">
                    {previewSlide.primary_cta_label || 'Donate Now'} ({previewSlide.primary_cta_url || '/donate'})
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-white border border-[#D5DFD8] text-[#242B27] text-xs font-medium">
                    {previewSlide.secondary_cta_label || 'Explore Our Work'} ({previewSlide.secondary_cta_url || '/campaigns'})
                  </span>
                </div>
              </div>
              <div className="md:col-span-7">
                <div className="aspect-[16/9] w-full rounded-lg overflow-hidden border border-[#D5DFD8] bg-[#E8F0E9]">
                  <img
                    src={previewSlide.image_url}
                    alt={previewSlide.heading}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {slides.map((s, idx) => {
            const isEditing = editingSlide?.id === s.id;
            const moveSlide = async (direction: -1 | 1) => {
              const swapIdx = idx + direction;
              if (swapIdx < 0 || swapIdx >= slides.length) return;
              const reordered = [...slides];
              const [item] = reordered.splice(idx, 1);
              reordered.splice(swapIdx, 0, item);
              await adminFetch('/hero-slides/reorder', token, {
                method: 'PUT',
                body: JSON.stringify({ orderedIds: reordered.map((r) => r.id) }),
              });
              await loadAll();
              notify('Slide order updated');
            };

            return (
              <div key={s.id} className="border border-[#D5DFD8] rounded-lg p-3.5 space-y-3 bg-[#FFFEFC]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-[#525B56] w-5 shrink-0">
                      #{idx + 1}
                    </span>
                    <img
                      src={s.image_url}
                      alt={s.heading}
                      className="w-24 aspect-[16/9] object-cover rounded border border-[#D5DFD8] shrink-0 bg-[#E8F0E9]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#242B27] truncate">{s.heading}</p>
                      <p className="text-xs text-[#525B56] line-clamp-1">{s.description}</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5 truncate">
                        Buttons: {s.primary_cta_label} ({s.primary_cta_url}) · {s.secondary_cta_label} ({s.secondary_cta_url})
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveSlide(-1)}
                      title="Move slide up"
                      aria-label={`Move slide ${idx + 1} up`}
                      className="p-1.5 rounded border border-[#D5DFD8] text-[#525B56] hover:bg-[#E4ECE6] disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => void moveSlide(1)}
                      title="Move slide down"
                      aria-label={`Move slide ${idx + 1} down`}
                      className="p-1.5 rounded border border-[#D5DFD8] text-[#525B56] hover:bg-[#E4ECE6] disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSlide(isEditing && editingSlide ? editingSlide : s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D5DFD8] text-[#242B27] hover:bg-[#E4ECE6]"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSlideError(null);
                        setEditingSlide(isEditing ? null : { ...s });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#C7DDD1] bg-[#E8F0E9] text-[#145C43] font-medium"
                    >
                      <Pencil className="w-3.5 h-3.5" /> {isEditing ? 'Close' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/hero-slides/${s.id}`, token, {
                          method: 'PUT',
                          body: JSON.stringify({
                            heading: s.heading,
                            description: s.description,
                            imageUrl: s.image_url,
                            primaryCtaLabel: s.primary_cta_label,
                            primaryCtaUrl: s.primary_cta_url,
                            secondaryCtaLabel: s.secondary_cta_label,
                            secondaryCtaUrl: s.secondary_cta_url,
                            textAlign: s.text_align,
                            sortOrder: s.sort_order,
                            isActive: s.is_active !== 1,
                          }),
                        });
                        await loadAll();
                        notify(s.is_active ? 'Slide disabled' : 'Slide enabled');
                      }}
                      className={`px-2 py-1 rounded font-medium ${
                        s.is_active
                          ? 'text-[#145C43] hover:underline'
                          : 'text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A]'
                      }`}
                    >
                      {s.is_active ? 'Active (Disable)' : 'Disabled (Enable)'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/hero-slides/${s.id}`, token, { method: 'DELETE' });
                        if (editingSlide?.id === s.id) setEditingSlide(null);
                        if (previewSlide?.id === s.id) setPreviewSlide(null);
                        await loadAll();
                        notify('Slide removed');
                      }}
                      className="text-[#DC2626] hover:underline px-1"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {isEditing && editingSlide && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSlideError(null);
                      try {
                        await adminFetch(`/hero-slides/${editingSlide.id}`, token, {
                          method: 'PUT',
                          body: JSON.stringify({
                            heading: editingSlide.heading,
                            description: editingSlide.description,
                            imageUrl: editingSlide.image_url,
                            primaryCtaLabel: editingSlide.primary_cta_label,
                            primaryCtaUrl: editingSlide.primary_cta_url,
                            secondaryCtaLabel: editingSlide.secondary_cta_label,
                            secondaryCtaUrl: editingSlide.secondary_cta_url,
                            textAlign: editingSlide.text_align,
                            sortOrder: editingSlide.sort_order,
                            isActive: editingSlide.is_active === 1,
                          }),
                        });
                        setEditingSlide(null);
                        await loadAll();
                        notify('Slide updated');
                      } catch (err) {
                        setSlideError(err instanceof Error ? err.message : 'Unable to save slide.');
                      }
                    }}
                    className="pt-3 border-t border-[#D5DFD8] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Headline *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingSlide.heading}
                          onChange={(e) =>
                            setEditingSlide((prev) => (prev ? { ...prev, heading: e.target.value } : prev))
                          }
                          className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Image URL (or Upload Replacement) *
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required
                            value={editingSlide.image_url}
                            onChange={(e) =>
                              setEditingSlide((prev) =>
                                prev ? { ...prev, image_url: e.target.value } : prev
                              )
                            }
                            className="flex-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
                          />
                          <label className="px-2.5 py-2 text-xs border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6] inline-flex items-center gap-1 shrink-0">
                            <Upload className="w-3.5 h-3.5" /> Replace
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  const url = await uploadAdminImage(f, token);
                                  setEditingSlide((prev) =>
                                    prev ? { ...prev, image_url: url } : prev
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                        Description *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingSlide.description}
                        onChange={(e) =>
                          setEditingSlide((prev) =>
                            prev ? { ...prev, description: e.target.value } : prev
                          )
                        }
                        className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Primary Button Label
                        </label>
                        <input
                          type="text"
                          value={editingSlide.primary_cta_label}
                          onChange={(e) =>
                            setEditingSlide((prev) =>
                              prev ? { ...prev, primary_cta_label: e.target.value } : prev
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Primary Button Link
                        </label>
                        <input
                          type="text"
                          value={editingSlide.primary_cta_url}
                          onChange={(e) =>
                            setEditingSlide((prev) =>
                              prev ? { ...prev, primary_cta_url: e.target.value } : prev
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Secondary Button Label
                        </label>
                        <input
                          type="text"
                          value={editingSlide.secondary_cta_label}
                          onChange={(e) =>
                            setEditingSlide((prev) =>
                              prev ? { ...prev, secondary_cta_label: e.target.value } : prev
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#525B56] mb-1">
                          Secondary Button Link
                        </label>
                        <input
                          type="text"
                          value={editingSlide.secondary_cta_url}
                          onChange={(e) =>
                            setEditingSlide((prev) =>
                              prev ? { ...prev, secondary_cta_url: e.target.value } : prev
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg hover:bg-[#0F4733]"
                      >
                        Save Slide Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewSlide(editingSlide)}
                        className="px-3 py-2 text-xs font-medium border border-[#D5DFD8] rounded-lg hover:bg-[#E4ECE6]"
                      >
                        Preview Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSlide(null)}
                        className="px-3 py-2 text-xs text-[#525B56] hover:text-[#242B27]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSlideError(null);
            try {
              await adminFetch('/hero-slides', token, {
                method: 'POST',
                body: JSON.stringify({ ...newSlide, sortOrder: slides.length + 1, isActive: true }),
              });
              setNewSlide({
                heading: '',
                description: '',
                imageUrl: '',
                primaryCtaLabel: 'Donate Now',
                primaryCtaUrl: '/donate',
                secondaryCtaLabel: 'Explore Our Work',
                secondaryCtaUrl: '/campaigns',
              });
              await loadAll();
              notify('New hero slide added');
            } catch (err) {
              setSlideError(err instanceof Error ? err.message : 'Unable to add slide.');
            }
          }}
          className="pt-4 border-t border-[#D5DFD8] space-y-3"
        >
          <p className="text-xs font-semibold text-[#242B27]">Add New Carousel Slide</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="New slide heading *"
              value={newSlide.heading}
              onChange={(e) => setNewSlide({ ...newSlide, heading: e.target.value })}
              className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              required
              placeholder="Supporting description *"
              value={newSlide.description}
              onChange={(e) => setNewSlide({ ...newSlide, description: e.target.value })}
              className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Image URL *"
                value={newSlide.imageUrl}
                onChange={(e) => setNewSlide({ ...newSlide, imageUrl: e.target.value })}
                className="flex-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              />
              <label className="px-2.5 py-2 text-xs border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6] shrink-0">
                Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const url = await uploadAdminImage(f, token);
                      setNewSlide((prev) => ({ ...prev, imageUrl: url }));
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
            <input
              type="text"
              placeholder="Primary CTA Label"
              value={newSlide.primaryCtaLabel}
              onChange={(e) => setNewSlide({ ...newSlide, primaryCtaLabel: e.target.value })}
              className="px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              placeholder="Primary Link (/donate)"
              value={newSlide.primaryCtaUrl}
              onChange={(e) => setNewSlide({ ...newSlide, primaryCtaUrl: e.target.value })}
              className="px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              placeholder="Secondary CTA Label"
              value={newSlide.secondaryCtaLabel}
              onChange={(e) => setNewSlide({ ...newSlide, secondaryCtaLabel: e.target.value })}
              className="px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              placeholder="Secondary Link (/campaigns)"
              value={newSlide.secondaryCtaUrl}
              onChange={(e) => setNewSlide({ ...newSlide, secondaryCtaUrl: e.target.value })}
              className="px-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg hover:bg-[#0F4733] inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Slide
            </button>
          </div>
        </form>
      </section>

      {/* Impact Metrics */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">
          Verified Impact Metrics
        </h2>
        <p className="text-xs text-[#525B56]">
          Only metrics marked Verified with a non-empty value are published on the homepage.
        </p>
        <div className="space-y-3">
          {metrics.map((m) => (
            <div key={m.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-[#E4ECE6] p-3 rounded-lg">
              <input
                type="text"
                value={m.label}
                onChange={(e) =>
                  setMetrics((prev) => prev.map((x) => (x.id === m.id ? { ...x, label: e.target.value } : x)))
                }
                className="sm:col-span-3 px-2.5 py-1.5 text-xs border border-[#D5DFD8] rounded"
              />
              <input
                type="text"
                placeholder="Verified figure (e.g. 1,250+)"
                value={m.value_text}
                onChange={(e) =>
                  setMetrics((prev) => prev.map((x) => (x.id === m.id ? { ...x, value_text: e.target.value } : x)))
                }
                className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono border border-[#D5DFD8] rounded"
              />
              <input
                type="text"
                placeholder="Verification note"
                value={m.unit_note}
                onChange={(e) =>
                  setMetrics((prev) => prev.map((x) => (x.id === m.id ? { ...x, unit_note: e.target.value } : x)))
                }
                className="sm:col-span-3 px-2.5 py-1.5 text-xs border border-[#D5DFD8] rounded"
              />
              <label className="sm:col-span-2 flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={m.is_verified === 1}
                  onChange={(e) =>
                    setMetrics((prev) =>
                      prev.map((x) => (x.id === m.id ? { ...x, is_verified: e.target.checked ? 1 : 0 } : x))
                    )
                  }
                  className="accent-[#145C43]"
                />
                Verified
              </label>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/impact-metrics/${m.id}`, token, {
                    method: 'PUT',
                    body: JSON.stringify({
                      label: m.label,
                      valueText: m.value_text,
                      unitNote: m.unit_note,
                      isVerified: m.is_verified === 1,
                      isVisible: m.is_visible === 1,
                      sortOrder: m.sort_order,
                    }),
                  });
                  notify('Impact metric saved');
                }}
                className="sm:col-span-1 px-2.5 py-1.5 text-xs font-semibold bg-[#145C43] text-white rounded"
              >
                Save
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Donation Tiers */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">
          Suggested Donation Examples
        </h2>
        <div className="space-y-3">
          {tiers.map((t) => (
            <div key={t.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-[#E4ECE6] p-3 rounded-lg">
              <input
                type="number"
                value={Math.round(t.amount_paise / 100)}
                onChange={(e) =>
                  setTiers((prev) =>
                    prev.map((x) =>
                      x.id === t.id ? { ...x, amount_paise: Math.round(Number(e.target.value) * 100) } : x
                    )
                  )
                }
                className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono border border-[#D5DFD8] rounded"
              />
              <input
                type="text"
                value={t.description}
                onChange={(e) =>
                  setTiers((prev) => prev.map((x) => (x.id === t.id ? { ...x, description: e.target.value } : x)))
                }
                className="sm:col-span-8 px-2.5 py-1.5 text-xs border border-[#D5DFD8] rounded"
              />
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/donation-tiers/${t.id}`, token, {
                    method: 'PUT',
                    body: JSON.stringify({
                      amountRupees: Math.round(t.amount_paise / 100),
                      description: t.description,
                      isActive: t.is_active === 1,
                    }),
                  });
                  notify('Donation tier updated');
                }}
                className="sm:col-span-2 px-3 py-1.5 text-xs font-semibold bg-[#145C43] text-white rounded"
              >
                Save Tier
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Causes */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">Areas of Work / Causes</h2>
        <div className="space-y-3">
          {causes.map((c) => (
            <div key={c.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-[#E4ECE6] p-3 rounded-lg">
              <input
                type="text"
                value={c.title}
                onChange={(e) =>
                  setCauses((prev) => prev.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)))
                }
                className="sm:col-span-3 px-2.5 py-1.5 text-xs border border-[#D5DFD8] rounded"
              />
              <input
                type="text"
                value={c.description}
                onChange={(e) =>
                  setCauses((prev) => prev.map((x) => (x.id === c.id ? { ...x, description: e.target.value } : x)))
                }
                className="sm:col-span-6 px-2.5 py-1.5 text-xs border border-[#D5DFD8] rounded"
              />
              <label className="sm:col-span-2 flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={c.is_active === 1}
                  onChange={(e) =>
                    setCauses((prev) =>
                      prev.map((x) => (x.id === c.id ? { ...x, is_active: e.target.checked ? 1 : 0 } : x))
                    )
                  }
                  className="accent-[#145C43]"
                />
                Active
              </label>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/causes/${c.id}`, token, {
                    method: 'PUT',
                    body: JSON.stringify({
                      title: c.title,
                      description: c.description,
                      imageUrl: c.image_url,
                      sortOrder: c.sort_order,
                      isActive: c.is_active === 1,
                    }),
                  });
                  notify('Cause updated');
                }}
                className="sm:col-span-1 px-2.5 py-1.5 text-xs font-semibold bg-[#145C43] text-white rounded"
              >
                Save
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">FAQ Management</h2>
        <div className="space-y-2">
          {faqs.map((f) => (
            <div key={f.id} className="border border-[#E4ECE6] rounded-lg p-3 flex justify-between gap-4 text-xs">
              <div>
                <p className="font-semibold text-[#242B27]">{f.question}</p>
                <p className="text-[#525B56] mt-0.5">{f.answer}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/faqs/${f.id}`, token, { method: 'DELETE' });
                  await loadAll();
                  notify('FAQ deleted');
                }}
                className="text-[#DC2626] shrink-0 hover:underline"
              >
                Delete
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminFetch('/faqs', token, { method: 'POST', body: JSON.stringify(newFaq) });
            setNewFaq({ question: '', answer: '', category: 'General' });
            await loadAll();
            notify('FAQ added');
          }}
          className="pt-3 border-t border-[#E4ECE6] space-y-2"
        >
          <input
            type="text"
            required
            placeholder="New FAQ question *"
            value={newFaq.question}
            onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
          />
          <textarea
            rows={2}
            required
            placeholder="Answer *"
            value={newFaq.answer}
            onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
          />
          <button type="submit" className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg">
            <Plus className="w-3.5 h-3.5" /> Add FAQ
          </button>
        </form>
      </section>

      {/* Impact Stories Manager */}
      <section className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#242B27]">
            Impact Stories &amp; Field Updates ({stories.length})
          </h2>
          <p className="text-xs text-[#525B56]">
            Publish genuine community stories only when informed participant consent is verified.
          </p>
        </div>

        {stories.length > 0 && (
          <div className="space-y-2.5">
            {stories.map((st) => (
              <div
                key={st.id}
                className="border border-[#E4ECE6] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#145C43]">{st.program_name}</span>
                    {st.location && <span className="text-[#525B56]">· {st.location}</span>}
                    <span className="text-[11px] font-medium text-[#525B56]">
                      · {st.is_published && st.consent_verified ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="font-semibold text-sm text-[#242B27]">{st.title}</p>
                  <p className="text-[#525B56]">{st.summary}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch(`/impact-stories/${st.id}`, token, {
                        method: 'PUT',
                        body: JSON.stringify({
                          title: st.title,
                          programName: st.program_name,
                          location: st.location,
                          summary: st.summary,
                          storyText: st.story_text,
                          imageUrl: st.image_url,
                          consentVerified: st.consent_verified === 1,
                          isPublished: st.is_published !== 1,
                          sortOrder: st.sort_order,
                        }),
                      });
                      await loadAll();
                      notify(st.is_published ? 'Story unpublished' : 'Story published');
                    }}
                    className="text-[#145C43] font-medium hover:underline"
                  >
                    {st.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch(`/impact-stories/${st.id}`, token, { method: 'DELETE' });
                      await loadAll();
                      notify('Story removed');
                    }}
                    className="text-[#DC2626] hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setStoryError(null);
            if (!newStory.consentVerified && newStory.isPublished) {
              setStoryError('Please verify participant consent before publishing an impact story.');
              return;
            }
            try {
              await adminFetch('/impact-stories', token, {
                method: 'POST',
                body: JSON.stringify({
                  ...newStory,
                  storyText: newStory.summary,
                  sortOrder: stories.length + 1,
                }),
              });
              setNewStory({
                title: '',
                programName: 'Food & Nutrition Support',
                location: '',
                summary: '',
                imageUrl: '',
                consentVerified: false,
                isPublished: true,
              });
              await loadAll();
              notify('Impact story saved');
            } catch (err) {
              setStoryError(err instanceof Error ? err.message : 'Unable to save impact story.');
            }
          }}
          className="pt-3 border-t border-[#E4ECE6] space-y-3"
        >
          <p className="text-xs font-semibold text-[#242B27]">Add Impact Story</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Story Title *"
              value={newStory.title}
              onChange={(e) => setNewStory({ ...newStory, title: e.target.value })}
              className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              placeholder="Program (e.g. Education Support)"
              value={newStory.programName}
              onChange={(e) => setNewStory({ ...newStory, programName: e.target.value })}
              className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <input
              type="text"
              placeholder="City / District"
              value={newStory.location}
              onChange={(e) => setNewStory({ ...newStory, location: e.target.value })}
              className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder="Verified impact story summary *"
            value={newStory.summary}
            onChange={(e) => setNewStory({ ...newStory, summary: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Optional Photo URL (/uploads/...)"
              value={newStory.imageUrl}
              onChange={(e) => setNewStory({ ...newStory, imageUrl: e.target.value })}
              className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
            <label className="px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6]">
              Upload Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const url = await uploadAdminImage(f, token);
                    setNewStory((prev) => ({ ...prev, imageUrl: url }));
                  }
                }}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newStory.consentVerified}
                onChange={(e) => setNewStory({ ...newStory, consentVerified: e.target.checked })}
                className="accent-[#145C43]"
              />
              Informed consent verified
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newStory.isPublished}
                onChange={(e) => setNewStory({ ...newStory, isPublished: e.target.checked })}
                className="accent-[#145C43]"
              />
              Publish immediately
            </label>
          </div>
          {storyError && <p className="text-xs text-[#DC2626]">{storyError}</p>}
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> Save Impact Story
          </button>
        </form>
      </section>
    </div>
  );
};

export const AdminCommunityView: React.FC<{
  token: string;
  mode: 'volunteers' | 'messages' | 'newsletter';
}> = ({ token, mode }) => {
  const [volunteers, setVolunteers] = useState<
    Array<{
      id: number;
      full_name: string;
      email: string;
      phone: string;
      city: string;
      interest_area: string;
      availability: string;
      message: string;
      status: string;
      created_at: string;
    }>
  >([]);
  const [messages, setMessages] = useState<
    Array<{
      id: number;
      name: string;
      email: string;
      phone: string;
      subject: string;
      message: string;
      status: string;
      created_at: string;
    }>
  >([]);
  const [subscribers, setSubscribers] = useState<
    Array<{ id: number; email: string; status: string; created_at: string }>
  >([]);

  const load = useCallback(async () => {
    if (mode === 'volunteers') {
      const res = await adminFetch<{ volunteers: typeof volunteers }>('/volunteers', token);
      setVolunteers(res.volunteers);
    } else if (mode === 'messages') {
      const res = await adminFetch<{ messages: typeof messages }>('/messages', token);
      setMessages(res.messages);
    } else {
      const res = await adminFetch<{ subscribers: typeof subscribers }>('/newsletter', token);
      setSubscribers(res.subscribers);
    }
  }, [token, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  if (mode === 'volunteers') {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Volunteer Applications</h1>
        <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
          {volunteers.length === 0 ? (
            <p className="p-8 text-sm text-[#525B56] text-center">No volunteer applications submitted yet.</p>
          ) : (
            <div className="divide-y divide-[#E4ECE6]">
              {volunteers.map((v) => (
                <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm text-[#242B27]">{v.full_name}</p>
                    <p className="text-[#525B56]">
                      {v.email} · {v.phone} {v.city ? `· ${v.city}` : ''}
                    </p>
                    <p className="text-[#78716C] mt-1">
                      {v.interest_area} · {v.availability} · Applied {formatDateShort(v.created_at)}
                    </p>
                    {v.message && <p className="mt-1 text-[#242B27]">{v.message}</p>}
                  </div>
                  <select
                    value={v.status}
                    onChange={async (e) => {
                      await adminFetch(`/volunteers/${v.id}`, token, {
                        method: 'PUT',
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      await load();
                    }}
                    className="px-2.5 py-1.5 border border-[#D5DFD8] rounded-lg capitalize bg-[#F8F6EF]"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="approved">Approved</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'messages') {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Contact Messages</h1>
        <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
          {messages.length === 0 ? (
            <p className="p-8 text-sm text-[#525B56] text-center">No contact enquiries received yet.</p>
          ) : (
            <div className="divide-y divide-[#E4ECE6]">
              {messages.map((m) => (
                <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm text-[#242B27]">{m.subject}</p>
                    <p className="text-[#525B56]">
                      From: {m.name} ({m.email}{m.phone ? `, ${m.phone}` : ''}) · {formatDateShort(m.created_at)}
                    </p>
                    <p className="mt-2 text-[#242B27] whitespace-pre-line">{m.message}</p>
                  </div>
                  <select
                    value={m.status}
                    onChange={async (e) => {
                      await adminFetch(`/messages/${m.id}`, token, {
                        method: 'PUT',
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      await load();
                    }}
                    className="px-2.5 py-1.5 border border-[#D5DFD8] rounded-lg capitalize bg-[#F8F6EF] shrink-0"
                  >
                    <option value="unread">Unread</option>
                    <option value="read">Read</option>
                    <option value="replied">Replied</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-semibold text-[#242B27]">Newsletter Subscribers</h1>
      <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
        {subscribers.length === 0 ? (
          <p className="p-8 text-sm text-[#525B56] text-center">No newsletter subscribers yet.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Subscribed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-4 font-medium">{s.email}</td>
                  <td className="py-2.5 px-4 capitalize">{s.status}</td>
                  <td className="py-2.5 px-4 text-[#525B56]">{formatDateShort(s.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const AdminSettingsAndSecurityView: React.FC<{
  token: string;
  section: 'settings' | 'users' | 'audit';
  onChanged: () => void;
}> = ({ token, section, onChanged }) => {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [gatewayStatus, setGatewayStatus] = useState<{
    razorpayConfigured: boolean;
    webhookConfigured: boolean;
  }>({ razorpayConfigured: false, webhookConfigured: false });
  const [users, setUsers] = useState<
    Array<{ id: number; email: string; full_name: string; is_active: number; role_label: string; role_id: number }>
  >([]);
  const [roles, setRoles] = useState<Array<{ id: number; name: string; label: string }>>([]);
  const [newUser, setNewUser] = useState({ fullName: '', email: '', password: '', roleId: 2 });
  const [logs, setLogs] = useState<
    Array<{ id: number; action: string; entity_type: string; admin_email: string | null; ip_address: string; created_at: string; details_json: string }>
  >([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (section === 'settings') {
        const res = await adminFetch<{
          settings: Record<string, string>;
          gatewayStatus: { razorpayConfigured: boolean; webhookConfigured: boolean };
        }>('/settings', token);
        setSettings(res.settings);
        setGatewayStatus(res.gatewayStatus);
      } else if (section === 'users') {
        const res = await adminFetch<{ users: typeof users; roles: typeof roles }>('/users', token);
        setUsers(res.users);
        setRoles(res.roles);
      } else {
        const res = await adminFetch<{ logs: typeof logs }>('/audit-logs', token);
        setLogs(res.logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load section.');
    }
  }, [token, section]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return <p className="text-sm text-[#DC2626]">{error}</p>;
  }

  if (section === 'settings') {
    const saveSettings = async (e: React.FormEvent) => {
      e.preventDefault();
      await adminFetch('/settings', token, {
        method: 'PUT',
        body: JSON.stringify({ settings }),
      });
      setNotice('Organisation settings saved.');
      onChanged();
      setTimeout(() => setNotice(null), 3000);
    };

    return (
      <form onSubmit={saveSettings} className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#242B27]">
              Organisation Settings, Branding & SEO
            </h1>
            <p className="text-xs text-[#525B56]">
              Configure verified contact details, statutory disclosures, brand colours, SEO metadata, and legal pages.
            </p>
          </div>
          {notice && (
            <span className="text-xs font-medium text-[#145C43] bg-[#E8F0E9] border border-[#C7DDD1] px-3 py-1.5 rounded-lg">
              {notice}
            </span>
          )}
        </div>

        {/* Payment Gateway Environment Status */}
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 text-xs space-y-1.5">
          <p className="font-semibold text-sm text-[#242B27]">Payment Gateway Configuration Status</p>
          <p className="text-[#525B56]">
            Razorpay Server Keys (<code className="font-mono">RAZORPAY_KEY_ID</code> &{' '}
            <code className="font-mono">RAZORPAY_KEY_SECRET</code>):{' '}
            <strong>{gatewayStatus.razorpayConfigured ? 'Configured' : 'Not configured (Sandbox Mode active)'}</strong>
          </p>
          <p className="text-[#525B56]">
            Webhook Signature Verification (<code className="font-mono">RAZORPAY_WEBHOOK_SECRET</code>):{' '}
            <strong>{gatewayStatus.webhookConfigured ? 'Configured' : 'Awaiting server secret'}</strong>
          </p>
        </div>

        {(!settings.contact_email || !settings.contact_phone || !settings.office_address) && (
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 text-xs text-[#92400E]">
            <strong>Official contact details incomplete:</strong> Please add your verified contact email, phone number, and office address below so visitors see them on the Contact page and footer.
          </div>
        )}

        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#242B27]">Identity & Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium mb-1">Organisation Name</label>
              <input
                type="text"
                value={settings.org_name || ''}
                onChange={(e) => setSettings({ ...settings, org_name: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Official Logo URL or Upload</label>
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded-lg bg-[#F8F6EF] border border-[#D5DFD8] shrink-0">
                  <BrandMark
                    logoUrl={settings.logo_url}
                    orgName={settings.org_name || 'Sanwariya Foundation'}
                    variant="emblem"
                    size="sm"
                  />
                </div>
                <input
                  type="text"
                  value={settings.logo_url || ''}
                  onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                  placeholder="Using official Sanwariya Foundation logo (optional override URL)"
                  className="flex-1 px-3 py-2 border border-[#D5DFD8] rounded-lg"
                />
                <label className="px-3 py-2 border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6]">
                  Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const url = await uploadAdminImage(f, token);
                        setSettings((prev) => ({ ...prev, logo_url: url }));
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Official Contact Email</label>
              <input
                type="email"
                value={settings.contact_email || ''}
                onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Official Contact Phone</label>
              <input
                type="text"
                value={settings.contact_phone || ''}
                onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">WhatsApp Number (with country code)</label>
              <input
                type="text"
                value={settings.whatsapp_number || ''}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                placeholder="+91..."
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Available Contact Hours</label>
              <input
                type="text"
                value={settings.contact_hours || ''}
                onChange={(e) => setSettings({ ...settings, contact_hours: e.target.value })}
                placeholder="e.g. Mon–Sat, 10:00 AM – 6:00 PM"
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Registered Office Address</label>
              <input
                type="text"
                value={settings.office_address || ''}
                onChange={(e) => setSettings({ ...settings, office_address: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Google Maps Embed URL (optional)</label>
              <input
                type="url"
                value={settings.google_maps_embed_url || ''}
                onChange={(e) => setSettings({ ...settings, google_maps_embed_url: e.target.value })}
                placeholder="https://www.google.com/maps/embed?..."
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Verified Legal Registration Info (CIN / Trust / 12A / 80G)</label>
              <input
                type="text"
                value={settings.legal_registration_summary || ''}
                onChange={(e) => setSettings({ ...settings, legal_registration_summary: e.target.value })}
                placeholder="Enter only verified statutory registration details"
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
            <div>
              <label className="block font-medium mb-1">Primary Brand Colour</label>
              <input
                type="color"
                value={settings.primary_color || '#145C43'}
                onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                className="h-9 w-20 border border-[#D5DFD8] rounded"
              />
            </div>
            <label className="flex items-center gap-2 pt-4">
              <input
                type="checkbox"
                checked={settings.show_recent_donors_public !== 'false'}
                onChange={(e) =>
                  setSettings({ ...settings, show_recent_donors_public: e.target.checked ? 'true' : 'false' })
                }
                className="accent-[#145C43]"
              />
              Show Public Donor List
            </label>
            <label className="flex items-center gap-2 pt-4">
              <input
                type="checkbox"
                checked={settings.tax_exemption_verified === 'true'}
                onChange={(e) =>
                  setSettings({ ...settings, tax_exemption_verified: e.target.checked ? 'true' : 'false' })
                }
                className="accent-[#145C43]"
              />
              80G Tax Exemption Verified
            </label>
          </div>
        </div>

        {/* Announcement Bar & Trust Badges */}
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4 text-xs">
          <h2 className="font-display text-base font-semibold text-[#242B27]">
            Announcement Bar &amp; Verified Trust Badges
          </h2>
          <div className="space-y-3">
            <label className="flex items-center gap-2 font-medium text-[#242B27]">
              <input
                type="checkbox"
                checked={settings.announcement_enabled === 'true'}
                onChange={(e) =>
                  setSettings({ ...settings, announcement_enabled: e.target.checked ? 'true' : 'false' })
                }
                className="accent-[#145C43]"
              />
              Show top Announcement Bar above navigation
            </label>
            <div>
              <label className="block font-medium mb-1">Announcement Bar Text</label>
              <input
                type="text"
                value={settings.announcement_text || ''}
                onChange={(e) => setSettings({ ...settings, announcement_text: e.target.value })}
                placeholder="Supporting community welfare, food security, education & compassionate care across India"
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4ECE6] space-y-2.5">
            <p className="font-semibold text-[#242B27]">
              Verified Statutory &amp; Transparency Badges (mark verified ONLY after certificates are confirmed)
            </p>
            {(() => {
              let parsedBadges: TrustBadgeSetting[] = [];
              try {
                parsedBadges = JSON.parse(settings.trust_badges_json || '[]') as TrustBadgeSetting[];
              } catch {
                parsedBadges = [];
              }
              const updateBadges = (next: TrustBadgeSetting[]) =>
                setSettings({ ...settings, trust_badges_json: JSON.stringify(next) });
              return (
                <div className="space-y-2">
                  {parsedBadges.map((b, idx) => (
                    <div key={b.key || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-[#E4ECE6] rounded-lg p-2.5">
                      <input
                        type="text"
                        value={b.label}
                        onChange={(e) => {
                          const next = [...parsedBadges];
                          next[idx] = { ...b, label: e.target.value };
                          updateBadges(next);
                        }}
                        placeholder="Badge label"
                        className="sm:col-span-5 px-2.5 py-1.5 border border-[#D5DFD8] rounded"
                      />
                      <input
                        type="text"
                        value={b.referenceNote}
                        onChange={(e) => {
                          const next = [...parsedBadges];
                          next[idx] = { ...b, referenceNote: e.target.value };
                          updateBadges(next);
                        }}
                        placeholder="Certificate ref or note"
                        className="sm:col-span-4 px-2.5 py-1.5 border border-[#D5DFD8] rounded"
                      />
                      <label className="sm:col-span-3 flex items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(b.verified)}
                          onChange={(e) => {
                            const next = [...parsedBadges];
                            next[idx] = { ...b, verified: e.target.checked };
                            updateBadges(next);
                          }}
                          className="accent-[#145C43]"
                        />
                        Verified
                      </label>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4 text-xs">
          <h2 className="font-display text-base font-semibold text-[#242B27]">Mission, Vision & SEO</h2>
          <div>
            <label className="block font-medium mb-1">About Summary</label>
            <textarea
              rows={2}
              value={settings.about_summary || ''}
              onChange={(e) => setSettings({ ...settings, about_summary: e.target.value })}
              className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Mission Statement</label>
              <textarea
                rows={3}
                value={settings.mission_statement || ''}
                onChange={(e) => setSettings({ ...settings, mission_statement: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Vision Statement</label>
              <textarea
                rows={3}
                value={settings.vision_statement || ''}
                onChange={(e) => setSettings({ ...settings, vision_statement: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Default SEO Title</label>
              <input
                type="text"
                value={settings.seo_title || ''}
                onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })}
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Official Domain (for Sitemap)</label>
              <input
                type="text"
                value={settings.website_domain || ''}
                onChange={(e) => setSettings({ ...settings, website_domain: e.target.value })}
                placeholder="https://sanwariyafoundation.org"
                className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Default SEO Meta Description</label>
            <input
              type="text"
              value={settings.seo_description || ''}
              onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })}
              className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
            />
          </div>
        </div>

        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4 text-xs">
          <h2 className="font-display text-base font-semibold text-[#242B27]">Legal & Policy Pages</h2>
          <div>
            <label className="block font-medium mb-1">Privacy Policy</label>
            <textarea
              rows={3}
              value={settings.privacy_policy || ''}
              onChange={(e) => setSettings({ ...settings, privacy_policy: e.target.value })}
              className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Terms & Conditions</label>
            <textarea
              rows={3}
              value={settings.terms_conditions || ''}
              onChange={(e) => setSettings({ ...settings, terms_conditions: e.target.value })}
              className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Refund & Cancellation Policy</label>
            <textarea
              rows={3}
              value={settings.refund_policy || ''}
              onChange={(e) => setSettings({ ...settings, refund_policy: e.target.value })}
              className="w-full px-3 py-2 border border-[#D5DFD8] rounded-lg"
            />
          </div>
        </div>

        <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#145C43] text-white text-sm font-semibold">
          Save All Settings
        </button>
      </form>
    );
  }

  if (section === 'users') {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Admin Users & Roles</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            try {
              await adminFetch('/users', token, { method: 'POST', body: JSON.stringify(newUser) });
              setNewUser({ fullName: '', email: '', password: '', roleId: 2 });
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to create user.');
            }
          }}
          className="bg-white border border-[#D5DFD8] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Full Name *"
            value={newUser.fullName}
            onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
            className="px-3 py-2 border border-[#D5DFD8] rounded-lg"
          />
          <input
            type="email"
            required
            placeholder="Email *"
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            className="px-3 py-2 border border-[#D5DFD8] rounded-lg"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+ chars) *"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            className="px-3 py-2 border border-[#D5DFD8] rounded-lg"
          />
          <div className="flex gap-2">
            <select
              value={newUser.roleId}
              onChange={(e) => setNewUser({ ...newUser, roleId: Number(e.target.value) })}
              className="flex-1 px-2.5 py-2 border border-[#D5DFD8] rounded-lg"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <button type="submit" className="px-3 py-2 bg-[#145C43] text-white font-semibold rounded-lg">
              Create
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium">{u.full_name}</td>
                  <td className="py-3 px-4">{u.email}</td>
                  <td className="py-3 px-4">{u.role_label}</td>
                  <td className="py-3 px-4">{u.is_active ? 'Active' : 'Disabled'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-semibold text-[#242B27]">Security & Audit Logs</h1>
      <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Admin</th>
                <th className="py-3 px-4 font-medium">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{l.created_at}</td>
                  <td className="py-2.5 px-4 font-medium">{l.action}</td>
                  <td className="py-2.5 px-4">{l.admin_email || '-'}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{l.ip_address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
