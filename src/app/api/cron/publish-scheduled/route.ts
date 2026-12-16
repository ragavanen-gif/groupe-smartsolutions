import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { publishPost, isInstagramConfigured } from "@/lib/marketing/instagram";
import type { MarketingMediaType } from "@/lib/marketing/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type DuePost = {
  id: string;
  network: string;
  media_type: MarketingMediaType | null;
  image_url: string | null;
  image_urls: string[] | null;
  caption: string | null;
  hashtags: string[] | null;
  scheduled_at: string | null;
};

/**
 * Publication automatique des posts programmés dont la date est atteinte.
 * Déclenché par le cron Vercel (voir vercel.json). Seul Instagram est
 * publiable automatiquement ; les autres réseaux restent « programmés »
 * (publication manuelle).
 */
export async function GET(request: Request) {
  // Sécurité : Vercel envoie "Authorization: Bearer ${CRON_SECRET}".
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
  }

  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("marketing_posts")
    .select(
      "id, network, media_type, image_url, image_urls, caption, hashtags, scheduled_at"
    )
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const due = (data ?? []) as DuePost[];
  const configured = await isInstagramConfigured();
  const results: Array<{ id: string; status: string; detail?: string }> = [];

  for (const p of due) {
    const now = new Date().toISOString();

    if (p.network !== "instagram") {
      // Non publiable automatiquement : on laisse « programmé ».
      results.push({ id: p.id, status: "skipped", detail: "réseau non auto" });
      continue;
    }

    // Le cron ne dispose pas de session : les images doivent déjà être des
    // URLs publiques (uploadées au moment de la création dans l'admin).
    const type = p.media_type ?? "feed";
    const httpUrls = (
      type === "carousel" ? p.image_urls ?? [] : [p.image_url]
    ).filter((u): u is string => typeof u === "string" && u.startsWith("http"));
    const enoughMedia = type === "carousel" ? httpUrls.length >= 2 : httpUrls.length >= 1;

    if (!configured || !enoughMedia) {
      await supabase
        .from("marketing_posts")
        .update({
          status: "failed",
          publish_log: {
            error: !configured
              ? "Instagram non configuré"
              : "Image(s) manquante(s) ou non publiques",
            failed_at: now,
            via: "cron",
          },
          updated_at: now,
        })
        .eq("id", p.id);
      results.push({ id: p.id, status: "failed" });
      continue;
    }

    try {
      const caption = [p.caption, p.hashtags?.join(" ")]
        .filter(Boolean)
        .join("\n\n");
      const networkPostId = await publishPost({
        media_type: type,
        image_url: p.image_url,
        image_urls: p.image_urls,
        caption,
      });
      await supabase
        .from("marketing_posts")
        .update({
          status: "published",
          published_at: now,
          publish_log: { network_post_id: networkPostId, published_at: now, via: "cron" },
          updated_at: now,
        })
        .eq("id", p.id);
      results.push({ id: p.id, status: "published" });
    } catch (err) {
      await supabase
        .from("marketing_posts")
        .update({
          status: "failed",
          publish_log: { error: String(err), failed_at: now, via: "cron" },
          updated_at: now,
        })
        .eq("id", p.id);
      results.push({ id: p.id, status: "failed", detail: String(err) });
    }
  }

  return NextResponse.json({ processed: results.length, now: nowIso, results });
}
