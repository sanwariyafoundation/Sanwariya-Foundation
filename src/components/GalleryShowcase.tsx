import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon, X } from 'lucide-react';
import type { GalleryItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface GalleryShowcaseProps {
  items: GalleryItem[];
  previewLimit?: number;
}

export const GalleryShowcase: React.FC<GalleryShowcaseProps> = ({ items, previewLimit }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category).filter(Boolean)));
    return ['All', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    const base =
      selectedCategory === 'All'
        ? items
        : items.filter((item) => item.category.toLowerCase() === selectedCategory.toLowerCase());
    return previewLimit ? base.slice(0, previewLimit) : base;
  }, [items, selectedCategory, previewLimit]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % filteredItems.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredItems.length]);

  if (!items || items.length === 0) {
    return (
      <div className="card-surface p-8 text-center text-sm text-[#525B56]">
        Gallery photographs and field updates are managed by the foundation administration team.
      </div>
    );
  }

  const activeItem = lightboxIdx !== null ? filteredItems[lightboxIdx] : null;

  return (
    <div className="space-y-6">
      {categories.length > 1 && (
        <div
          role="tablist"
          aria-label="Gallery category filters"
          className="flex items-center gap-2 overflow-x-auto pb-1 sm:overflow-visible sm:flex-wrap"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat);
                  setLightboxIdx(null);
                }}
                className={`px-3.5 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#145C43] text-white border-[#145C43]'
                    : 'bg-white text-[#485951] border-[#DCE6DF] hover:border-[#145C43] hover:text-[#145C43]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {filteredItems.map((item, idx) => (
          <article key={item.id} className="card-interactive overflow-hidden flex flex-col group">
            <button
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="relative aspect-[4/3] w-full bg-[#EAF3EC] overflow-hidden block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#145C43]"
              aria-label={`View ${item.title}`}
            >
              {item.media_type === 'video' ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#113B2B] text-white p-4 text-center">
                  <Film className="w-8 h-8 text-[#F0C869] mb-2" aria-hidden="true" />
                  <span className="text-xs font-medium">{item.title}</span>
                </div>
              ) : (
                <ResilientImage
                  src={item.media_url}
                  alt={item.title}
                  fallbackLabel={item.title}
                  className="w-full h-full object-cover object-center transition-transform duration-300 lg:group-hover:scale-[1.02]"
                />
              )}
              <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity">
                {item.media_type === 'video' ? (
                  <Film className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </button>
            <div className="p-4 flex-1 flex flex-col">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#145C43] mb-1">
                {item.category}
              </p>
              <h3 className="font-display text-base font-semibold text-[#17241E] leading-snug">
                {item.title}
              </h3>
              {item.description && (
                <p className="mt-1 text-xs sm:text-sm text-[#485951] line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Accessible Lightbox Modal */}
      {activeItem && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          className="fixed inset-0 z-50 bg-[#0B2E21]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-xl border border-[#DCE6DF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCE6DF]">
              <div className="min-w-0 pr-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#145C43]">
                  {activeItem.category}
                </p>
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#17241E] truncate">
                  {activeItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close lightbox"
                className="w-11 h-11 rounded-xl border border-[#DCE6DF] flex items-center justify-center text-[#17241E] hover:bg-[#EAF3EC] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-[#0E1E17] aspect-[16/10] flex items-center justify-center">
              {activeItem.media_type === 'video' ? (
                <video
                  src={activeItem.media_url}
                  controls
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={activeItem.media_url}
                  alt={activeItem.title}
                  className="w-full h-full object-contain"
                />
              )}

              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous gallery item"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + filteredItems.length) % filteredItems.length)
                    }
                    className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 text-[#145C43] flex items-center justify-center shadow-md hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next gallery item"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredItems.length)}
                    className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 text-[#145C43] flex items-center justify-center shadow-md hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {activeItem.description && (
              <div className="px-4 py-3 text-xs sm:text-sm text-[#485951] bg-[#F4F8F5] flex items-center justify-between gap-4">
                <p>{activeItem.description}</p>
                <span className="font-mono text-xs text-[#5B6D64] shrink-0">
                  {lightboxIdx + 1} / {filteredItems.length}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
