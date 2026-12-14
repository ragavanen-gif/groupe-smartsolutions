import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import {
  publishImageToInstagram,
  isInstagramConfigured,
} from "@/lib/marketing/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type DuePost = {
  id: string;
  network: string;
  image_url: string | null;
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
    .select("id, network, image_url, caption, hashtags, scheduled_at")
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

    if (!configured || !p.image_url || !p.image_url.startsWith("http")) {
      await supabase
        .from("marketing_posts")
        .update({
          status: "failed",
          publish_log: {
            error: !configured
              ? "Instagram non configuré"
              : "Image manquante ou invalide",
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
      const networkPostId = await publishImageToInstagram(p.image_url, caption);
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
