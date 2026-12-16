"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type {
  MarketingPost,
  MarketingCampaign,
  MarketingSocialAccount,
  MarketingSegment,
  MarketingNetwork,
  MarketingMediaType,
  PostStatus,
  GeneratePostInput,
  GeneratedContent,
} from "./types";
import { generatePostWithClaude } from "./claude";
import { generateSquareImage } from "./images";
import { publishPost, isInstagramConfigured } from "./instagram";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Non authentifié");
  return { supabase, userId: user.id };
}

// ── Posts ─────────────────────────────────────────────────────────────────────

export async function getMarketingPosts(filters?: {
  status?: PostStatus;
  network?: MarketingNetwork;
  segment?: MarketingSegment;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<MarketingPost[]> {
  const { supabase } = await requireAdmin();
  let q = supabase
    .from("marketing_posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(filters?.limit ?? 100);

  if (filters?.status) q = q.eq("status", filters.status);
  if (filters?.network) q = q.eq("network", filters.network);
  if (filters?.segment) q = q.eq("segment", filters.segment);
  if (filters?.from) q = q.gte("scheduled_at", filters.from);
  if (filters?.to) q = q.lte("scheduled_at", filters.to);

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as MarketingPost[];
}

export async function getPostStats(): Promise<Record<PostStatus, number>> {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("marketing_posts").select("status");
  const stats: Record<string, number> = {
    draft: 0,
    pending_validation: 0,
    approved: 0,
    scheduled: 0,
    published: 0,
    failed: 0,
    rejected: 0,
    revoked: 0,
  };
  for (const row of (data ?? []) as { status: string }[])
    stats[row.status] = (stats[row.status] ?? 0) + 1;
  return stats as Record<PostStatus, number>;
}

export async function createMarketingPost(post: {
  segment: MarketingSegment;
  network: MarketingNetwork;
  media_type?: MarketingMediaType;
  title?: string;
  caption: string;
  hashtags?: string[];
  cta?: string;
  image_url?: string;
  image_urls?: string[];
  image_prompt?: string;
  scheduled_at?: string | null;
  campaign_id?: string | null;
  generation_data?: Record<string, unknown>;
  status?: PostStatus;
}): Promise<{ id: string }> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("marketing_posts")
    .insert({ ...post, status: post.status ?? "draft" })
    .select("id")
    .single();
  if (error) throw error;
  revalidatePath("/admin/reseaux");
  return data as { id: string };
}

export async function updateMarketingPost(
  id: string,
  updates: Partial<
    Pick<
      MarketingPost,
      | "caption"
      | "hashtags"
      | "cta"
      | "image_url"
      | "image_urls"
      | "media_type"
      | "image_prompt"
      | "scheduled_at"
      | "status"
      | "rejected_reason"
      | "title"
      | "network"
      | "segment"
    >
  >
): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_posts")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function deleteMarketingPost(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("marketing_posts").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function schedulePost(id: string, scheduledAt: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_posts")
    .update({
      status: "scheduled",
      scheduled_at: scheduledAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function submitForValidation(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_posts")
    .update({ status: "pending_validation", updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function rejectPost(id: string, reason: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_posts")
    .update({
      status: "rejected",
      rejected_reason: reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function revokePost(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_posts")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

/**
 * Approuve un post. Si le réseau est Instagram, qu'une image est présente et
 * qu'Instagram est configuré, publie automatiquement. Sinon le post est
 * simplement "approuvé" (publication manuelle : copier/coller le contenu).
 */
export async function approvePost(id: string): Promise<{ published: boolean }> {
  const { supabase } = await requireAdmin();

  const { data: post, error: fetchErr } = await supabase
    .from("marketing_posts")
    .select("network, media_type, image_url, image_urls, caption, hashtags")
    .eq("id", id)
    .single();
  if (fetchErr) throw fetchErr;

  const now = new Date().toISOString();
  let status: PostStatus = "approved";
  let publishLog: Record<string, unknown> = {};
  const p = post as {
    network: string;
    media_type: MarketingMediaType | null;
    image_url: string | null;
    image_urls: string[] | null;
    caption: string | null;
    hashtags: string[] | null;
  };

  const hasMedia =
    Boolean(p.image_url) || Boolean(p.image_urls && p.image_urls.length);
  if (p.network === "instagram" && hasMedia && (await isInstagramConfigured())) {
    try {
      const fullCaption = [p.caption, p.hashtags?.join(" ")]
        .filter(Boolean)
        .join("\n\n");
      const networkPostId = await publishPost({
        media_type: p.media_type,
        image_url: p.image_url,
        image_urls: p.image_urls,
        caption: fullCaption,
      });
      status = "published";
      publishLog = { network_post_id: networkPostId, published_at: now };
    } catch (err) {
      status = "failed";
      publishLog = { error: String(err), failed_at: now };
    }
  }

  const { error } = await supabase
    .from("marketing_posts")
    .update({
      status,
      approved_at: now,
      published_at: status === "published" ? now : null,
      publish_log: publishLog,
      updated_at: now,
    })
    .eq("id", id);
  if (error) throw error;

  if (status === "failed")
    throw new Error(`Approuvé mais publication échouée : ${publishLog.error}`);
  revalidatePath("/admin/reseaux");
  return { published: status === "published" };
}

/** Marque un post comme publié manuellement (l'admin l'a posté lui-même). */
export async function markPublished(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("marketing_posts")
    .update({ status: "published", published_at: now, updated_at: now })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

// ── Génération IA ──────────────────────────────────────────────────────────────

export async function generateContent(
  input: GeneratePostInput
): Promise<GeneratedContent> {
  await requireAdmin();
  return generatePostWithClaude(input);
}

export async function generateImage(prompt: string): Promise<string> {
  await requireAdmin();
  return generateSquareImage(prompt);
}

// ── Campagnes ────────────────────────────────────────────────────────────────

export async function getCampaigns(): Promise<MarketingCampaign[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("marketing_campaigns")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as MarketingCampaign[];
}

export async function createCampaign(campaign: {
  name: string;
  objective?: string;
  segment?: MarketingSegment;
  networks?: MarketingNetwork[];
  date_start?: string | null;
  date_end?: string | null;
}): Promise<{ id: string }> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("marketing_campaigns")
    .insert({ ...campaign, status: "draft" })
    .select("id")
    .single();
  if (error) throw error;
  revalidatePath("/admin/reseaux");
  return data as { id: string };
}

export async function deleteCampaign(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("marketing_campaigns").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

// ── Comptes réseaux ─────────────────────────────────────────────────────────────

export async function getSocialAccounts(): Promise<MarketingSocialAccount[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("marketing_social_accounts")
    .select("*")
    .order("network");
  if (error) throw error;
  return (data ?? []) as MarketingSocialAccount[];
}

export async function upsertSocialAccount(account: {
  id?: string;
  network: MarketingNetwork;
  account_name?: string;
  profile_url?: string;
  status?: "connected" | "disconnected";
}): Promise<void> {
  const { supabase } = await requireAdmin();
  const row = {
    network: account.network,
    account_name: account.account_name ?? null,
    profile_url: account.profile_url ?? null,
    status: account.status ?? "connected",
  };
  const { error } = account.id
    ? await supabase.from("marketing_social_accounts").update(row).eq("id", account.id)
    : await supabase.from("marketing_social_accounts").insert(row);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}

export async function deleteSocialAccount(id: string): Promise<void> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("marketing_social_accounts")
    .delete()
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reseaux");
}
