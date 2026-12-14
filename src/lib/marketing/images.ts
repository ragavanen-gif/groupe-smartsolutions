"use server";

/**
 * Génération d'image carrée via l'un des fournisseurs configurés.
 * Priorité : Replicate (FLUX) > Google Imagen > Stability AI.
 * Si aucune clé n'est définie, lève une erreur claire.
 */
export async function generateSquareImage(prompt: string): Promise<string> {
  const clean = prompt.replace(/\s+/g, " ").trim().slice(0, 500);
  const full = `${clean}. Professional photography, natural lighting, high quality, no text, no logos, no watermarks.`;

  if (process.env.REPLICATE_API_TOKEN) return withReplicate(full);
  if (process.env.GEMINI_API_KEY) return withImagen(full);
  if (process.env.STABILITY_API_KEY) return withStability(full);
  throw new Error(
    "Aucune clé de génération d'image configurée (REPLICATE_API_TOKEN, GEMINI_API_KEY ou STABILITY_API_KEY)."
  );
}

async function withReplicate(prompt: string): Promise<string> {
  const key = process.env.REPLICATE_API_TOKEN!;
  const start = await fetch(
    "https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        Prefer: "wait=60",
      },
      body: JSON.stringify({
        input: { prompt, aspect_ratio: "1:1", output_format: "jpg", output_quality: 90 },
      }),
    }
  );
  if (!start.ok) throw new Error(`Replicate ${start.status}: ${await start.text()}`);
  let result = (await start.json()) as {
    id: string;
    status: string;
    output?: string | string[];
    error?: string;
  };
  let attempts = 0;
  while (result.status !== "succeeded" && result.status !== "failed" && attempts < 30) {
    await new Promise((r) => setTimeout(r, 2000));
    const poll = await fetch(`https://api.replicate.com/v1/predictions/${result.id}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    result = (await poll.json()) as typeof result;
    attempts++;
  }
  if (result.status === "failed" || result.error) throw new Error(`Replicate: ${result.error}`);
  const out = Array.isArray(result.output) ? result.output[0] : result.output;
  if (!out) throw new Error("Aucune image retournée.");
  const img = await fetch(out);
  const b64 = Buffer.from(await img.arrayBuffer()).toString("base64");
  return `data:image/jpeg;base64,${b64}`;
}

async function withImagen(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY!;
  for (const model of ["imagen-3.0-generate-002", "imagen-3.0-fast-generate-001"]) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: "1:1" },
        }),
      }
    );
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Imagen ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {
      predictions: Array<{ bytesBase64Encoded: string; mimeType: string }>;
    };
    const img = data.predictions?.[0];
    if (!img?.bytesBase64Encoded) throw new Error("Aucune image retournée par Imagen.");
    return `data:${img.mimeType ?? "image/png"};base64,${img.bytesBase64Encoded}`;
  }
  throw new Error("Imagen non disponible pour cette clé.");
}

async function withStability(prompt: string): Promise<string> {
  const key = process.env.STABILITY_API_KEY!;
  const res = await fetch(
    "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        text_prompts: [
          { text: prompt, weight: 1 },
          { text: "text, watermark, logo, blurry, low quality", weight: -1 },
        ],
        cfg_scale: 8,
        height: 1024,
        width: 1024,
        steps: 35,
        samples: 1,
        style_preset: "photographic",
      }),
    }
  );
  if (!res.ok) throw new Error(`Stability ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { artifacts: Array<{ base64: string }> };
  const b64 = data.artifacts?.[0]?.base64;
  if (!b64) throw new Error("Aucune image retournée par Stability.");
  return `data:image/png;base64,${b64}`;
}
