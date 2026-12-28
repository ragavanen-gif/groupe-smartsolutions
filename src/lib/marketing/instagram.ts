"use server";

import { createClient } from "@/lib/supabase/server";

const GRAPH = "https://graph.facebook.com/v21.0";

export async function isInstagramConfigured(): Promise<boolean> {
  return Boolean(
    process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID
  );
}

function creds(): { token: string; igId: string } {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const igId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
  if (!token || !igId) throw new Error("Configuration Instagram manquante.");
  return { token, igId };
}

/**
 * Si l'image est une data:URL (générée côté admin), on l'envoie dans le bucket
 * public Supabase "marketing-images" et on renvoie son URL publique. L'API Meta
 * récupère l'image par URL : elle doit donc être accessible publiquement.
 */
async function toPublicUrl(imageUrl: string): Promise<string> {
  if (!imageUrl.startsWith("data:")) return imageUrl;
  const match = imageUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!match) throw new Error("Format image invalide.");
  const [, mimeType, base64Data] = match;
  const ext = mimeType.split("/")[1] ?? "jpg";
  const filename = `ig-publish/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const buffer = Buffer.from(base64Data, "base64");
  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("marketing-images")
    .upload(filename, buffer, { contentType: mimeType, upsert: true });
  if (error) throw new Error(`Upload image : ${error.message}`);
  const { data } = supabase.storage.from("marketing-images").getPublicUrl(filename);
  return data.publicUrl;
}

/** Crée un container média et renvoie son id. */
async function createContainer(
  igId: string,
  token: string,
  params: Record<string, string>
): Promise<string> {
  const res = await fetch(`${GRAPH}/${igId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...params, access_token: token }),
  });
  const data = (await res.json()) as { id?: string; error?: { message: string } };
  if (!res.ok || !data.id)
    throw new Error(
      `Container Instagram : ${data.error?.message ?? JSON.stringify(data)}`
    );
  return data.id;
}

/**
 * Attend que le container soit FINISHED (prêt à publier). Les vidéos (Reels)
 * demandent plus de temps d'encodage que les images : on autorise plus de
 * tentatives et un intervalle plus long via les paramètres.
 */
async function waitForContainer(
  containerId: string,
  token: string,
  { attempts: maxAttempts = 20, interval = 3000 }: { attempts?: number; interval?: number } = {}
): Promise<void> {
  let status = "IN_PROGRESS";
  let attempts = 0;
  while (status !== "FINISHED" && status !== "ERROR" && attempts < maxAttempts) {
    await new Promise((r) => setTimeout(r, interval));
    const s = await fetch(
      `${GRAPH}/${containerId}?fields=status_code&access_token=${token}`
    );
    const sd = (await s.json()) as { status_code?: string };
    status = sd.status_code ?? "IN_PROGRESS";
    attempts++;
  }
  if (status === "ERROR") throw new Error("Container Instagram en erreur.");
  if (status !== "FINISHED") throw new Error("Container Instagram : délai dépassé.");
}

/** Publie un container préparé et renvoie l'id du post. */
async function publishContainer(
  igId: string,
  token: string,
  creationId: string
): Promise<string> {
  const res = await fetch(`${GRAPH}/${igId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: creationId, access_token: token }),
  });
  const data = (await res.json()) as { id?: string; error?: { message: string } };
  if (!res.ok || !data.id)
    throw new Error(
      `Publication Instagram : ${data.error?.message ?? JSON.stringify(data)}`
    );
  return data.id;
}

/** Post simple (une image) dans le fil. */
export async function publishImageToInstagram(
  imageUrl: string,
  caption: string
): Promise<string> {
  const { token, igId } = creds();
  const publicUrl = await toPublicUrl(imageUrl);
  const containerId = await createContainer(igId, token, {
    image_url: publicUrl,
    caption,
  });
  await waitForContainer(containerId, token);
  return publishContainer(igId, token, containerId);
}

/** Carrousel (2 à 10 images) dans le fil. */
export async function publishCarouselToInstagram(
  imageUrls: string[],
  caption: string
): Promise<string> {
  const { token, igId } = creds();
  const urls = imageUrls.filter(Boolean);
  if (urls.length < 2) throw new Error("Un carrousel nécessite au moins 2 images.");
  if (urls.length > 10) throw new Error("Un carrousel accepte au maximum 10 images.");

  // 1) Un container "enfant" par image.
  const childIds: string[] = [];
  for (const url of urls) {
    const publicUrl = await toPublicUrl(url);
    const childId = await createContainer(igId, token, {
      image_url: publicUrl,
      is_carousel_item: "true",
    });
    childIds.push(childId);
  }
  // Les enfants doivent être prêts avant d'assembler le carrousel.
  for (const id of childIds) await waitForContainer(id, token);

  // 2) Container "parent" de type CAROUSEL.
  const parentId = await createContainer(igId, token, {
    media_type: "CAROUSEL",
    children: childIds.join(","),
    caption,
  });
  await waitForContainer(parentId, token);
  return publishContainer(igId, token, parentId);
}

/** Story (une image). Les stories ne prennent pas de légende via l'API. */
export async function publishStoryToInstagram(imageUrl: string): Promise<string> {
  const { token, igId } = creds();
  const publicUrl = await toPublicUrl(imageUrl);
  const containerId = await createContainer(igId, token, {
    image_url: publicUrl,
    media_type: "STORIES",
  });
  await waitForContainer(containerId, token);
  return publishContainer(igId, token, containerId);
}

/**
 * Reel (vidéo verticale). L'URL doit pointer vers un MP4 (H.264/AAC, 9:16)
 * accessible publiquement. `share_to_feed` fait aussi apparaître le Reel dans
 * le fil. L'encodage vidéo côté Meta prend plusieurs dizaines de secondes.
 */
export async function publishReelToInstagram(
  videoUrl: string,
  caption: string
): Promise<string> {
  const { token, igId } = creds();
  const publicUrl = await toPublicUrl(videoUrl);
  const containerId = await createContainer(igId, token, {
    media_type: "REELS",
    video_url: publicUrl,
    caption,
    share_to_feed: "true",
  });
  // Vidéo : encodage plus long → on patiente davantage (jusqu'à ~3 min).
  await waitForContainer(containerId, token, { attempts: 45, interval: 4000 });
  return publishContainer(igId, token, containerId);
}

export type PublishablePost = {
  media_type?: "feed" | "carousel" | "story" | "reel" | null;
  image_url?: string | null;
  image_urls?: string[] | null;
  caption: string;
};

/** Aiguilleur : publie selon le type de média du post. */
export async function publishPost(post: PublishablePost): Promise<string> {
  const type = post.media_type ?? "feed";
  if (type === "carousel") {
    const urls = (post.image_urls ?? []).filter(Boolean);
    return publishCarouselToInstagram(urls, post.caption);
  }
  if (type === "reel") {
    const url = post.image_url ?? (post.image_urls ?? [])[0];
    if (!url) throw new Error("Reel : vidéo manquante.");
    return publishReelToInstagram(url, post.caption);
  }
  if (type === "story") {
    const url = post.image_url ?? (post.image_urls ?? [])[0];
    if (!url) throw new Error("Story : image manquante.");
    return publishStoryToInstagram(url);
  }
  const url = post.image_url ?? (post.image_urls ?? [])[0];
  if (!url) throw new Error("Post : image manquante.");
  return publishImageToInstagram(url, post.caption);
}
