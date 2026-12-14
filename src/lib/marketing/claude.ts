"use server";

import Anthropic from "@anthropic-ai/sdk";
import type {
  GeneratePostInput,
  GeneratedContent,
  MarketingSegment,
  MarketingNetwork,
} from "./types";

const MODEL = process.env.MARKETING_AI_MODEL || "claude-sonnet-5-5";

function getClient() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY manquant");
  return new Anthropic({ apiKey: key });
}

const SEGMENT_CONTEXT: Record<MarketingSegment, string> = {
  particuliers: `Tu crées du contenu pour des PARTICULIERS et porteurs de projets qui veulent créer, développer ou valoriser un projet (création d'activité, formation, projet d'acquisition).
L'objectif est de les inciter à découvrir l'accompagnement de Groupe Smart Solutions et à prendre contact.`,

  entrepreneurs: `Tu crées du contenu pour des ENTREPRENEURS et indépendants qui veulent lancer, structurer ou développer leur activité.
Mets en avant l'accompagnement, le conseil, la formation et les outils digitaux. Incite à prendre contact pour un échange.`,

  entreprises: `Tu crées du contenu pour des ENTREPRISES et professionnels qui veulent structurer leur stratégie, former leurs équipes, améliorer leurs processus ou concevoir des outils numériques.
Ton professionnel et crédible. Incite à discuter de leurs enjeux.`,
};

const NETWORK_CONSTRAINTS: Record<MarketingNetwork, string> = {
  instagram:
    "Instagram : visuels forts, émoji modérés, 5-10 hashtags pertinents, caption de 150-180 caractères max.",
  facebook:
    "Facebook : ton naturel et conversationnel, 300-500 caractères possibles, 3-5 hashtags, encourage les commentaires.",
  linkedin:
    "LinkedIn : ton professionnel, contenu à valeur ajoutée, 3-5 hashtags pro, appel à l'action business.",
  tiktok:
    "TikTok : ton dynamique, accroche ultra-percutante en 1 phrase, vocabulaire tendance, 5-8 hashtags.",
};

export async function generatePostWithClaude(
  input: GeneratePostInput
): Promise<GeneratedContent> {
  const client = getClient();

  const systemPrompt = `Tu es l'expert marketing de Groupe Smart Solutions, un groupe de conseil et de solutions digitales (groupesmartsolutions.fr).
Positionnement : « Les solutions pour créer, développer et valoriser votre richesse ». Domaines : accompagnement & conseil, coaching & formation, acquisition & patrimoine, solutions digitales, et événementiel (via la marque GO PRESTA).
Charte : aubergine foncé et magenta. Ton de marque : professionnel, ambitieux, accessible, rassurant, orienté résultats concrets.

${SEGMENT_CONTEXT[input.segment]}

Réseau cible : ${input.network}
${NETWORK_CONSTRAINTS[input.network]}

Ton rédactionnel demandé : ${input.tone}
Objectif marketing : ${input.objective}

RÈGLES ABSOLUES :
- N'invente jamais de prix, de rendements, de garanties, de chiffres ou de références clients non vérifiés.
- Ne fais aucune promesse de richesse rapide ni de réussite automatique.
- Le champ "caption" et toutes les versions "networkVersions" ne doivent JAMAIS dépasser 180 caractères.
- Le CTA ne doit pas contenir d'URL cliquable : utilise « 👉 Lien en bio » ou « Contactez-nous ».
- Le contenu doit être en français.
- Réponds UNIQUEMENT avec du JSON valide, sans texte autour, sans balise markdown.`;

  const hasImage = Boolean(input.imageUrl);
  const hasTheme = Boolean(input.thematic && input.thematic.trim());

  const brief = hasImage
    ? `Une IMAGE est fournie ci-dessous. Analyse-la attentivement (sujet, ambiance, couleurs, message visuel) et rédige une publication ${input.network} cohérente avec CE visuel.${
        hasTheme
          ? ` Oriente le contenu autour du thème : "${input.thematic}".`
          : ` Déduis toi-même le thème/sujet le plus pertinent à partir de l'image et renseigne-le dans le champ "thematic".`
      }`
    : `Génère une publication pour le réseau ${input.network} sur le thème : "${input.thematic}".`;

  const userPrompt = `${brief}

Réponds UNIQUEMENT en JSON valide avec exactement cette structure :
{
  "thematic": "thème/sujet de la publication (déduit de l'image si non fourni)",
  "accroches": ["accroche 1", "accroche 2", "accroche 3"],
  "caption": "texte principal (max 180 caractères)",
  "cta": "appel à l'action (ex: 👉 Lien en bio)",
  "hashtags": ["hashtag1", "hashtag2", "hashtag3", "hashtag4", "hashtag5"],
  "imagePrompt": "prompt EN ANGLAIS décrivant le visuel (descriptif, style photo pro, éclairage, ambiance, composition, sans texte ni logo)",
  "imageDesc": "description du visuel en français",
  "networkVersions": {
    "instagram": { "caption": "version instagram max 180 car.", "hashtags": ["tag1"] },
    "facebook": { "caption": "version facebook max 180 car.", "hashtags": ["tag1"] },
    "linkedin": { "caption": "version linkedin max 180 car.", "hashtags": ["tag1"] },
    "tiktok": { "caption": "version tiktok max 180 car.", "hashtags": ["tag1"] }
  }
}`;

  const userContent: Anthropic.MessageParam["content"] = hasImage
    ? [
        { type: "image", source: { type: "url", url: input.imageUrl! } },
        { type: "text", text: userPrompt },
      ]
    : userPrompt;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userContent }],
  });

  // Concatène TOUS les blocs texte (pas seulement le premier) : certains modèles
  // peuvent renvoyer un bloc non-texte en tête.
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  // Retire d'éventuelles balises markdown ```json ... ```
  const cleaned = text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();

  // Extrait l'objet JSON du premier "{" au dernier "}"
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    const reason = response.stop_reason === "max_tokens" ? " (réponse tronquée)" : "";
    throw new Error(`L'IA n'a pas retourné de JSON valide${reason}.`);
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as GeneratedContent;
  } catch {
    throw new Error("L'IA a renvoyé un JSON mal formé. Réessaie la génération.");
  }
}
