import type { HeroSlide } from '../types';

export const AUTO_ROTATE_MS = 4500;
export const SWIPE_MIN_DISTANCE_PX = 42;

export const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 1,
    heading: 'Every Hungry Street Dog Deserves a Meal',
    description:
      'Help provide fresh food to hungry stray dogs and support regular neighbourhood feeding drives.',
    image_url: '/assets/hero/slide-1-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#animal-welfare',
    text_align: 'left',
    image_position: 'center',
    sort_order: 1,
    is_active: 1,
  },
  {
    id: 2,
    heading: 'A Safe Place for Every Rescued Animal',
    description:
      'Support food, shelter and everyday care for homeless and abandoned animals who need protection.',
    image_url: '/assets/hero/slide-2-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#animal-welfare',
    text_align: 'left',
    image_position: 'center',
    sort_order: 2,
    is_active: 1,
  },
  {
    id: 3,
    heading: 'A Little Care Goes a Long Way',
    description:
      'Support Gau Seva through green fodder, clean shelter and compassionate care for cows.',
    image_url: '/assets/hero/slide-3-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#gau-seva',
    text_align: 'left',
    image_position: 'center',
    sort_order: 3,
    is_active: 1,
  },
  {
    id: 4,
    heading: 'Stand Beside Animals in Need',
    description:
      'Help vulnerable, sick and injured street animals receive timely treatment, medicine and care.',
    image_url: '/assets/hero/slide-4-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#animal-welfare',
    text_align: 'left',
    image_position: 'center',
    sort_order: 4,
    is_active: 1,
  },
  {
    id: 5,
    heading: 'Food, Water and Compassion',
    description:
      'Support our efforts to keep nourishing food and clean drinking water accessible to street animals.',
    image_url: '/assets/hero/slide-5-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#animal-welfare',
    text_align: 'left',
    image_position: 'center',
    sort_order: 5,
    is_active: 1,
  },
  {
    id: 6,
    heading: 'Together, We Can Make a Difference.',
    description:
      'Every act of kindness matters. Join us in animal welfare, Gau Seva, community food drives and grassroots support.',
    image_url: '/assets/hero/slide-6-1280.webp',
    primary_cta_label: 'Donate Now',
    primary_cta_url: '/donate',
    secondary_cta_label: 'Explore Our Work',
    secondary_cta_url: '/our-work#community-service',
    text_align: 'left',
    image_position: 'center',
    sort_order: 6,
    is_active: 1,
  },
];

export function getWrappedSlideIndex(targetIndex: number, slideCount: number): number {
  if (slideCount <= 0) return 0;
  return ((targetIndex % slideCount) + slideCount) % slideCount;
}

export interface AutoPlayConditions {
  slideCount: number;
  userPaused: boolean;
  isHovered: boolean;
  isFocusWithin: boolean;
  isTabHidden: boolean;
  prefersReducedMotion: boolean;
}

export function shouldAutoPlay(cond: AutoPlayConditions): boolean {
  return (
    cond.slideCount > 1 &&
    !cond.userPaused &&
    !cond.isHovered &&
    !cond.isFocusWithin &&
    !cond.isTabHidden &&
    !cond.prefersReducedMotion
  );
}

export function detectSwipeDirection(
  dx: number,
  dy: number,
  minDistance = SWIPE_MIN_DISTANCE_PX
): 'next' | 'prev' | null {
  if (Math.abs(dx) < minDistance) return null;
  if (Math.abs(dx) <= Math.abs(dy) * 1.2) return null;
  return dx < 0 ? 'next' : 'prev';
}
