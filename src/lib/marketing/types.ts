export type MarketingSegment = "particuliers" | "entrepreneurs" | "entreprises";
export type MarketingNetwork = "instagram" | "facebook" | "linkedin" | "tiktok";
export type MarketingMediaType = "feed" | "carousel" | "story" | "reel";

export const MEDIA_TYPE_LABELS: Record<MarketingMediaType, string> = {
  feed: "Post",
  carousel: "Carrousel",
  story: "Story",
  reel: "Reel",
};
export type PostStatus =
  | "draft"
  | "pending_validation"
  | "approved"
  | "scheduled"
  | "published"
  | "failed"
  | "rejected"
  | "revoked";

export type MarketingPost = {
  id: string;
  created_at: string;
  updated_at: string;
  segment: MarketingSegment;
  network: MarketingNetwork;
  status: PostStatus;
  media_type: MarketingMediaType;
  title: string | null;
  caption: string | null;
  hashtags: string[] | null;
  cta: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  image_prompt: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  approved_at: string | null;
  rejected_reason: string | null;
  campaign_id: string | null;
  generation_data: Record<string, unknown> | null;
  publish_log: Record<string, unknown> | null;
};

export type MarketingCampaign = {
  id: string;
  created_at: string;
  name: string;
  objective: string | null;
  segment: MarketingSegment | null;
  networks: MarketingNetwork[] | null;
  date_start: string | null;
  date_end: string | null;
  status: "active" | "paused" | "completed" | "draft";
};

export type MarketingSocialAccount = {
  id: string;
  created_at: string;
  network: MarketingNetwork;
  account_name: string | null;
  profile_url: string | null;
  status: "connected" | "disconnected";
};

export const SEGMENT_LABELS: Record<MarketingSegment, string> = {
  particuliers: "Particuliers & porteurs de projets",
  entrepreneurs: "Entrepreneurs & indépendants",
  entreprises: "Entreprises & professionnels",
};

export const NETWORK_LABELS: Record<MarketingNetwork, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
};

export const NETWORK_COLORS: Record<MarketingNetwork, string> = {
  instagram: "#E1306C",
  facebook: "#1877F2",
  linkedin: "#0A66C2",
  tiktok: "#111111",
};

export const STATUS_LABELS: Record<PostStatus, string> = {
  draft: "Brouillon",
  pending_validation: "En attente",
  approved: "Approuvé",
  scheduled: "Programmé",
  published: "Publié",
  failed: "Échoué",
  rejected: "Refusé",
  revoked: "Révoqué",
};

export const STATUS_COLORS: Record<PostStatus, { bg: string; color: string }> = {
  draft: { bg: "#f1e9f3", color: "#5f2b60" },
  pending_validation: { bg: "#FEF3C7", color: "#92400E" },
  approved: { bg: "#D1FAE5", color: "#065F46" },
  scheduled: { bg: "#DBEAFE", color: "#1E40AF" },
  published: { bg: "#D1FAE5", color: "#065F46" },
  failed: { bg: "#FEE2E2", color: "#991B1B" },
  rejected: { bg: "#FEE2E2", color: "#991B1B" },
  revoked: { bg: "#FEF3C7", color: "#92400E" },
};

export type GeneratePostInput = {
  segment: MarketingSegment;
  network: MarketingNetwork;
  thematic: string;
  tone: string;
  objective: string;
  /** URL publique d'une image fournie par l'admin : l'IA l'analyse (vision). */
  imageUrl?: string;
};

export type GeneratedContent = {
  /** Thème/sujet proposé par l'IA (utile quand il est déduit de l'image). */
  thematic?: string;
  accroches: string[];
  caption: string;
  cta: string;
  hashtags: string[];
  imagePrompt: string;
  imageDesc: string;
  networkVersions: Partial<
    Record<MarketingNetwork, { caption: string; hashtags: string[] }>
  >;
};
