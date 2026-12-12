export interface TrustBadgeSetting {
  key: string;
  label: string;
  referenceNote: string;
  verified: boolean;
}

export interface PublicSettings {
  org_name: string;
  org_tagline: string;
  logo_url: string;
  website_domain: string;
  announcement_enabled: boolean;
  announcement_text: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  contact_hours: string;
  office_address: string;
  google_maps_embed_url: string;
  correspondence_address?: string;
  legal_structure?: string;
  registration_number?: string;
  legal_registration_summary: string;
  status_12a_12ab?: string;
  status_80g?: string;
  status_fcra?: string;
  grievance_contact?: string;
  authorised_signatory?: string;
  tax_exemption_verified: boolean;
  tax_exemption_note: string;
  trust_badges: TrustBadgeSetting[];
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  show_recent_donors_public: boolean;
  show_testimonials_section: boolean;
  show_impact_section: boolean;
  about_summary: string;
  about_extended: string;
  mission_statement: string;
  vision_statement: string;
  values: Array<{ title: string; description: string }>;
  why_support: Array<{ title: string; description: string }>;
  social_links: Record<string, string>;
  seo_title: string;
  seo_description: string;
  privacy_policy: string;
  terms_conditions: string;
  refund_policy: string;
}

export interface HeroSlide {
  id: number;
  heading: string;
  description: string;
  image_url: string;
  primary_cta_label: string;
  primary_cta_url: string;
  secondary_cta_label: string;
  secondary_cta_url: string;
  text_align: 'left' | 'center';
  image_position: string;
  sort_order: number;
  is_active: number;
  created_at?: string;
}

export interface CauseItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: number;
}

export interface CampaignCategory {
  id: number;
  name: string;
  slug: string;
}

export interface Campaign {
  id: number;
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  category_id: number | null;
  category_name: string | null;
  category_slug: string | null;
  image_url: string;
  goal_amount_paise: number;
  base_raised_paise?: number;
  raised_amount_paise: number;
  remaining_amount_paise: number;
  progress_percent: number;
  verified_donor_count: number;
  status: 'draft' | 'published' | 'paused' | 'archived' | 'completed';
  is_featured: number;
  display_order: number;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImpactMetric {
  id: number;
  label: string;
  value_text: string;
  unit_note: string;
  is_verified: number;
  is_visible: number;
  sort_order: number;
}

export interface ImpactStoryItem {
  id: number;
  title: string;
  program_name: string;
  summary: string;
  story_text: string;
  image_url: string;
  location: string;
  consent_verified: number;
  is_published: number;
  sort_order: number;
  created_at: string;
}

export interface DonationTier {
  id: number;
  amount_paise: number;
  label: string;
  description: string;
  sort_order: number;
  is_active: number;
}

export interface RecentDonationPublic {
  id: number;
  display_name: string;
  amount_paise: number;
  currency: string;
  message: string;
  verified_at: string;
  campaign_title: string | null;
  campaign_slug: string | null;
}

export interface GalleryItem {
  id: number;
  title: string;
  description: string;
  category: string;
  media_type: 'image' | 'video';
  media_url: string;
  sort_order: number;
  is_published: number;
  created_at: string;
}

export interface TestimonialItem {
  id: number;
  author_name: string;
  location: string;
  quote: string;
  photo_url: string;
  submitted_date: string;
  is_approved: number;
  sort_order: number;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_published: number;
}

export interface BootstrapData {
  settings: PublicSettings;
  heroSlides: HeroSlide[];
  causes: CauseItem[];
  categories: CampaignCategory[];
  campaigns: Campaign[];
  impactMetrics: ImpactMetric[];
  impactStories: ImpactStoryItem[];
  donationTiers: DonationTier[];
  recentDonations: RecentDonationPublic[];
  galleryItems: GalleryItem[];
  testimonials: TestimonialItem[];
  faqs: FaqItem[];
  paymentConfig: {
    mode: 'razorpay' | 'upi_qr' | 'unconfigured';
    razorpayKeyId: string | null;
    currency: string;
    recurringEnabled: boolean;
  };
}

export interface PublicPolicyDoc {
  id: number;
  doc_code: string;
  slug: string;
  title: string;
  short_description: string;
  category: 'public_policy' | 'template' | 'email_template';
  version: string;
  status: string;
  is_published: boolean;
  requires_legal_review: boolean;
  public_download_allowed: boolean;
  has_custom_pdf: boolean;
  missing_fields: string[];
  resolved_markdown: string;
  updated_at: string;
  published_at: string | null;
}
