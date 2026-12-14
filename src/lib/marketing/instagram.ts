"use server";

import { createClient } from "@/lib/supabase/server";

export async function isInstagramConfigured(): Promise<boolean> {
  return Boolean(
    process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID
  );
}

/**
 * Publie une image + légende sur Instagram via la Graph API Meta.
 * Nécessite un compte Instagram Business relié à une page Facebook,
 * un token longue durée et le bucket Supabase public "marketing-images".
 */
export async function publishImageToInstagram(
  imageUrl: string,
  caption: string
): Promise<string> {
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  const igAccountId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
  if (!accessToken || !igAccountId)
    throw new Error("Configuration Instagram manquante.");

  let publicUrl = imageUrl;

  // Les images générées par IA sont en data:URL → upload sur Supabase Storage
  if (imageUrl.startsWith("data:")) {
    const match = imageUrl.match(/^data:(image\/\w+);base64,(.+)$/);
    if (!match) throw new Error("Format image invalide.");
    const [, mimeType, base64Data] = match;
    const ext = mimeType.split("/")[1] ?? "jpg";
    const filename = `ig-publish/${Date.now()}.${ext}`;
    const buffer = Buffer.from(base64Data, "base64");
    const supabase = await createClient();

    const { error: uploadError } = await supabase.storage
      .from("marketing-images")
      .upload(filename, buffer, { contentType: mimeType, upsert: true });
    if (uploadError) throw new Error(`Upload image : ${uploadError.message}`);

    const { data: urlData } = supabase.storage
      .from("marketing-images")
      .getPublicUrl(filename);
    publicUrl = urlData.publicUrl;
  }

  // Étape 1 : créer le container média
  const containerRes = await fetch(
    `https://graph.facebook.com/v21.0/${igAccountId}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: publicUrl, caption, access_token: accessToken }),
    }
  );
  const containerData = (await containerRes.json()) as {
    id?: string;
    error?: { message: string };
  };
  if (!containerRes.ok || !containerData.id)
    throw new Error(
      `Container Instagram : ${containerData.error?.message ?? JSON.stringify(containerData)}`
    );

  // Attendre FINISHED
  let status = "IN_PROGRESS";
  let attempts = 0;
  while (status !== "FINISHED" && status !== "ERROR" && attempts < 15) {
    await new Promise((r) => setTimeout(r, 3000));
    const s = await fetch(
      `https://graph.facebook.com/v21.0/${containerData.id}?fields=status_code&access_token=${accessToken}`
    );
    const sd = (await s.json()) as { status_code?: string };
    status = sd.status_code ?? "IN_PROGRESS";
    attempts++;
  }
  if (status === "ERROR") throw new Error("Container Instagram en erreur.");

  // Étape 2 : publier
  const publishRes = await fetch(
    `https://graph.facebook.com/v21.0/${igAccountId}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: containerData.id, access_token: accessToken }),
    }
  );
  const publishData = (await publishRes.json()) as {
    id?: string;
    error?: { message: string };
  };
  if (!publishRes.ok || !publishData.id)
    throw new Error(
      `Publication Instagram : ${publishData.error?.message ?? JSON.stringify(publishData)}`
    );

  return publishData.id;
}
