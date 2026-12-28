"use client";

import { useMemo, useState, useTransition } from "react";
import {
  LayoutDashboard,
  Sparkles,
  ListChecks,
  CalendarDays,
  ShieldCheck,
  Share2,
  Megaphone,
  Loader2,
  Wand2,
  ImageIcon,
  Film,
  Save,
  Trash2,
  Copy,
  Check,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  ExternalLink,
} from "lucide-react";
import {
  type MarketingPost,
  type MarketingCampaign,
  type MarketingSocialAccount,
  type MarketingSegment,
  type MarketingNetwork,
  type MarketingMediaType,
  type PostStatus,
  type GeneratedContent,
  SEGMENT_LABELS,
  NETWORK_LABELS,
  NETWORK_COLORS,
  STATUS_LABELS,
  STATUS_COLORS,
  MEDIA_TYPE_LABELS,
} from "@/lib/marketing/types";
import {
  createMarketingPost,
  updateMarketingPost,
  deleteMarketingPost,
  schedulePost,
  submitForValidation,
  approvePost,
  rejectPost,
  markPublished,
  generateContent,
  generateImage,
  getMarketingPosts,
  getPostStats,
  createCampaign,
  deleteCampaign,
  getCampaigns,
  upsertSocialAccount,
  deleteSocialAccount,
  getSocialAccounts,
} from "@/lib/marketing/actions";
import { createClient as createSupabaseBrowser } from "@/lib/supabase/client";

/**
 * Téléverse une image choisie par l'admin : conversion en JPEG (compatible
 * Instagram) + redimensionnement (max 1440 px), puis upload dans le bucket
 * public `marketing-images`. Renvoie l'URL publique.
 */
async function uploadOwnImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Image illisible (format non supporté ?)."));
    i.src = dataUrl;
  });

  const MAX = 1440;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > MAX || h > MAX) {
    const r = Math.min(MAX / w, MAX / h);
    w = Math.round(w * r);
    h = Math.round(h * r);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Conversion JPEG impossible."))),
      "image/jpeg",
      0.9
    )
  );

  const supabase = createSupabaseBrowser();
  const path = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage
    .from("marketing-images")
    .upload(path, blob, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(`Upload impossible : ${error.message}`);
  const { data } = supabase.storage.from("marketing-images").getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Téléverse une vidéo (Reel) choisie par l'admin, sans ré-encodage : le fichier
 * MP4 est envoyé tel quel dans le bucket public `marketing-images`. L'API Meta
 * récupère la vidéo par URL (doit donc rester publique). Renvoie l'URL publique.
 */
async function uploadOwnVideo(file: File): Promise<string> {
  if (!file.type.startsWith("video/")) {
    throw new Error("Fichier vidéo attendu (MP4 vertical).");
  }
  const MAX_BYTES = 90 * 1024 * 1024; // 90 Mo
  if (file.size > MAX_BYTES) {
    throw new Error("Vidéo trop lourde (max 90 Mo).");
  }
  const ext =
    (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") ||
    "mp4";
  const supabase = createSupabaseBrowser();
  const path = `reels/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from("marketing-images")
    .upload(path, file, { contentType: file.type || "video/mp4", upsert: true });
  if (error) throw new Error(`Upload vidéo impossible : ${error.message}`);
  const { data } = supabase.storage.from("marketing-images").getPublicUrl(path);
  return data.publicUrl;
}

type Tab =
  | "dashboard"
  | "studio"
  | "posts"
  | "calendar"
  | "validation"
  | "networks"
  | "campaigns";

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { id: "studio", label: "Studio IA", icon: Sparkles },
  { id: "posts", label: "Publications", icon: ListChecks },
  { id: "calendar", label: "Calendrier", icon: CalendarDays },
  { id: "validation", label: "Validation", icon: ShieldCheck },
  { id: "networks", label: "Réseaux", icon: Share2 },
  { id: "campaigns", label: "Campagnes", icon: Megaphone },
];

const SEGMENTS = Object.keys(SEGMENT_LABELS) as MarketingSegment[];
const NETWORKS = Object.keys(NETWORK_LABELS) as MarketingNetwork[];
const TONES = ["Inspirant", "Professionnel", "Chaleureux", "Dynamique", "Expert", "Pédagogique"];

export default function MarketingApp({
  initialPosts,
  initialStats,
  initialCampaigns,
  initialAccounts,
  aiConfigured,
  imageConfigured,
  igConfigured,
}: {
  initialPosts: MarketingPost[];
  initialStats: Record<PostStatus, number>;
  initialCampaigns: MarketingCampaign[];
  initialAccounts: MarketingSocialAccount[];
  aiConfigured: boolean;
  imageConfigured: boolean;
  igConfigured: boolean;
}) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [posts, setPosts] = useState(initialPosts);
  const [stats, setStats] = useState(initialStats);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [accounts, setAccounts] = useState(initialAccounts);

  async function refreshPosts() {
    const [p, s] = await Promise.all([getMarketingPosts(), getPostStats()]);
    setPosts(p);
    setStats(s);
  }
  async function refreshCampaigns() {
    setCampaigns(await getCampaigns());
  }
  async function refreshAccounts() {
    setAccounts(await getSocialAccounts());
  }

  const pendingCount = stats.pending_validation ?? 0;

  return (
    <div>
      <div className="flex items-center gap-2 text-pink-dark">
        <Share2 size={18} />
        <span className="eyebrow">Marketing &amp; réseaux sociaux</span>
      </div>
      <h1 className="mt-3 font-heading text-3xl font-bold text-plum-900 sm:text-4xl">
        Studio réseaux sociaux
      </h1>
      <p className="mt-2 max-w-2xl text-plum-700/80">
        Génère, planifie, valide et publie le contenu de Groupe Smart Solutions sur
        tes réseaux — Instagram, Facebook, LinkedIn et TikTok.
      </p>

      {/* Onglets */}
      <div className="mt-8 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-plum-900 text-white"
                  : "border border-plum/15 bg-white text-plum-700 hover:border-pink hover:text-pink"
              }`}
            >
              <Icon size={15} />
              {t.label}
              {t.id === "validation" && pendingCount > 0 && (
                <span className="ml-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[0.7rem] font-bold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {tab === "dashboard" && (
          <Dashboard
            stats={stats}
            aiConfigured={aiConfigured}
            imageConfigured={imageConfigured}
            igConfigured={igConfigured}
            onGoStudio={() => setTab("studio")}
          />
        )}
        {tab === "studio" && (
          <Studio
            aiConfigured={aiConfigured}
            imageConfigured={imageConfigured}
            campaigns={campaigns}
            onSaved={async () => {
              await refreshPosts();
              setTab("posts");
            }}
          />
        )}
        {tab === "posts" && (
          <Posts posts={posts} igConfigured={igConfigured} onChange={refreshPosts} />
        )}
        {tab === "calendar" && <Calendar posts={posts} />}
        {tab === "validation" && (
          <Validation
            posts={posts.filter((p) => p.status === "pending_validation")}
            igConfigured={igConfigured}
            onChange={refreshPosts}
          />
        )}
        {tab === "networks" && (
          <Networks
            accounts={accounts}
            igConfigured={igConfigured}
            onChange={refreshAccounts}
          />
        )}
        {tab === "campaigns" && (
          <Campaigns campaigns={campaigns} onChange={refreshCampaigns} />
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── Dashboard ─────────────────────────── */

function Dashboard({
  stats,
  aiConfigured,
  imageConfigured,
  igConfigured,
  onGoStudio,
}: {
  stats: Record<PostStatus, number>;
  aiConfigured: boolean;
  imageConfigured: boolean;
  igConfigured: boolean;
  onGoStudio: () => void;
}) {
  const total = Object.values(stats).reduce((a, b) => a + b, 0);
  const tiles: { label: string; value: number; color: string }[] = [
    { label: "Publications", value: total, color: "#4a1a4a" },
    { label: "Publiées", value: stats.published ?? 0, color: "#065F46" },
    { label: "Programmées", value: stats.scheduled ?? 0, color: "#1E40AF" },
    { label: "En attente", value: stats.pending_validation ?? 0, color: "#92400E" },
    { label: "Brouillons", value: stats.draft ?? 0, color: "#6B7280" },
  ];
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="rounded-2xl border border-plum/10 bg-white p-5 shadow-card"
          >
            <p className="text-3xl font-extrabold" style={{ color: t.color }}>
              {t.value}
            </p>
            <p className="mt-1 text-sm text-plum-700/70">{t.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
        <h2 className="font-heading text-lg font-bold text-plum-900">
          Configuration
        </h2>
        <p className="mt-1 text-sm text-plum-700/70">
          Le studio fonctionne même sans clés : tu peux créer et planifier
          manuellement. Les clés ci-dessous activent l&apos;IA et la publication
          automatique.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          <ConfigRow
            ok={aiConfigured}
            label="Génération de texte (IA)"
            hint="Variable ANTHROPIC_API_KEY"
          />
          <ConfigRow
            ok={imageConfigured}
            label="Génération d'images (IA)"
            hint="REPLICATE_API_TOKEN, GEMINI_API_KEY ou STABILITY_API_KEY"
          />
          <ConfigRow
            ok={igConfigured}
            label="Publication automatique Instagram"
            hint="INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_BUSINESS_ACCOUNT_ID"
          />
        </ul>
      </div>

      <button
        onClick={onGoStudio}
        className="inline-flex items-center gap-2 rounded-full bg-pink px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
      >
        <Sparkles size={16} /> Créer une publication
      </button>
    </div>
  );
}

function ConfigRow({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex items-start gap-3">
      {ok ? (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
      ) : (
        <XCircle size={18} className="mt-0.5 shrink-0 text-plum-300" />
      )}
      <span>
        <span className="font-semibold text-plum-900">{label}</span>
        <span className="block text-xs text-plum-700/60">
          {ok ? "Configuré" : `Non configuré — ${hint}`}
        </span>
      </span>
    </li>
  );
}

/* ─────────────────────────── Studio IA ─────────────────────────── */

function Studio({
  aiConfigured,
  imageConfigured,
  campaigns,
  onSaved,
}: {
  aiConfigured: boolean;
  imageConfigured: boolean;
  campaigns: MarketingCampaign[];
  onSaved: () => void;
}) {
  const [segment, setSegment] = useState<MarketingSegment>("entrepreneurs");
  const [network, setNetwork] = useState<MarketingNetwork>("instagram");
  const [thematic, setThematic] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [objective, setObjective] = useState("Générer des prises de contact");
  const [campaignId, setCampaignId] = useState("");

  const [gen, setGen] = useState<GeneratedContent | null>(null);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [cta, setCta] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [mediaType, setMediaType] = useState<MarketingMediaType>("feed");
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  const [busy, setBusy] = useState<null | "text" | "image" | "save">(null);
  const [error, setError] = useState("");

  async function doGenerate() {
    // Pour un Reel, `imageUrl` est une vidéo : l'IA (vision) ne peut pas
    // l'analyser → on génère les textes à partir du thème uniquement.
    const visionUrl = mediaType === "reel" ? undefined : imageUrl || undefined;
    if (!thematic.trim() && !visionUrl) {
      setError(
        mediaType === "reel"
          ? "Indique un thème pour générer les textes du Reel."
          : "Téléverse une image ou indique un thème."
      );
      return;
    }
    setError("");
    setBusy("text");
    try {
      const c = await generateContent({
        segment,
        network,
        thematic,
        tone,
        objective,
        imageUrl: visionUrl,
      });
      setGen(c);
      setCaption(c.networkVersions[network]?.caption ?? c.caption);
      setHashtags((c.networkVersions[network]?.hashtags ?? c.hashtags).join(" "));
      setCta(c.cta);
      setImagePrompt(c.imagePrompt);
      if (c.thematic && !thematic.trim()) setThematic(c.thematic);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  }

  async function doImage() {
    if (!imagePrompt.trim()) return;
    setError("");
    setBusy("image");
    try {
      setImageUrl(await generateImage(imagePrompt));
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  }

  async function doSave(status: PostStatus) {
    if (!caption.trim() && mediaType !== "story") {
      setError("La légende est vide.");
      return;
    }
    if (mediaType === "carousel" && imageUrls.length < 2) {
      setError("Un carrousel nécessite au moins 2 images.");
      return;
    }
    if (mediaType !== "carousel" && !imageUrl) {
      setError("Téléverse une image.");
      return;
    }
    setError("");
    setBusy("save");
    try {
      await createMarketingPost({
        segment,
        network,
        media_type: mediaType,
        caption,
        hashtags: hashtags.split(/\s+/).filter(Boolean),
        cta,
        image_url: mediaType === "carousel" ? imageUrls[0] : imageUrl || undefined,
        image_urls: mediaType === "carousel" ? imageUrls : undefined,
        image_prompt: imagePrompt || undefined,
        campaign_id: campaignId || null,
        status,
        generation_data: gen ? { accroches: gen.accroches, thematic, tone } : undefined,
      });
      onSaved();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Paramètres */}
      <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
        <h2 className="font-heading text-lg font-bold text-plum-900">
          1. Ton visuel
        </h2>
        <p className="mt-1 text-xs text-plum-700/60">
          Pars d&apos;un visuel : téléverse ton image <strong>ou</strong> génère-la
          par IA à partir d&apos;une description. L&apos;IA analyse ensuite le visuel
          pour écrire le thème, la légende et les hashtags.
        </p>
        {!aiConfigured && (
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            La clé IA (ANTHROPIC_API_KEY) n&apos;est pas configurée : la génération
            automatique est désactivée, mais tu peux remplir le contenu à la main
            ci-contre et l&apos;enregistrer.
          </div>
        )}
        <div className="mt-4 space-y-4">
          <Field label="Format de publication">
            <div className="flex gap-2">
              {(["feed", "carousel", "story", "reel"] as MarketingMediaType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMediaType(t)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                    mediaType === t
                      ? "border-pink bg-pink text-white"
                      : "border-plum/15 bg-ivory text-plum-700 hover:border-pink/40"
                  }`}
                >
                  {MEDIA_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </Field>

          {mediaType === "carousel" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {imageUrls.map((u, i) => (
                  <div key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={u}
                      alt={`Slide ${i + 1}`}
                      className="aspect-square w-full rounded-xl border border-plum/10 object-cover"
                    />
                    <span className="absolute left-1 top-1 rounded-full bg-plum-900/80 px-1.5 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setImageUrls(imageUrls.filter((_, j) => j !== i))}
                      className="absolute right-1 top-1 h-5 w-5 rounded-full bg-red-600 text-xs font-bold leading-none text-white"
                      aria-label="Retirer"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {imageUrls.length < 10 && (
                  <label
                    className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-plum/20 bg-ivory text-center text-xs font-semibold text-plum-700 hover:border-pink hover:text-pink ${
                      busy !== null ? "pointer-events-none opacity-40" : ""
                    }`}
                  >
                    {busy === "image" ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <ImageIcon size={18} />
                    )}
                    Ajouter
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        setError("");
                        setBusy("image");
                        try {
                          const url = await uploadOwnImage(f);
                          setImageUrls((prev) => [...prev, url]);
                        } catch (err) {
                          setError(String(err instanceof Error ? err.message : err));
                        } finally {
                          setBusy(null);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
              <p className="text-xs text-plum-700/60">
                2 à 10 images, dans l&apos;ordre d&apos;affichage. Téléverse tes slides une par une.
              </p>
            </div>
          ) : mediaType === "reel" ? (
            <div className="space-y-3">
              {imageUrl ? (
                <div className="space-y-2">
                  <video
                    src={imageUrl}
                    controls
                    playsInline
                    className="aspect-[9/16] w-full max-w-[220px] rounded-2xl border border-plum/10 bg-black object-cover"
                  />
                  <button
                    onClick={() => setImageUrl("")}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Retirer la vidéo
                  </button>
                </div>
              ) : (
                <label
                  className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-plum/20 bg-ivory px-6 py-8 text-center text-sm font-semibold text-plum-700 hover:border-pink hover:text-pink ${
                    busy !== null ? "pointer-events-none opacity-40" : ""
                  }`}
                >
                  {busy === "image" ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <Film size={20} />
                  )}
                  Téléverser ma vidéo (Reel)
                  <span className="text-xs font-normal text-plum-700/50">
                    MP4 vertical 9:16 — H.264/AAC, max 90 Mo
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      setError("");
                      setBusy("image");
                      try {
                        setImageUrl(await uploadOwnVideo(f));
                      } catch (err) {
                        setError(String(err instanceof Error ? err.message : err));
                      } finally {
                        setBusy(null);
                      }
                    }}
                  />
                </label>
              )}
              <p className="text-xs text-plum-700/60">
                Pour un Reel, téléverse directement ta vidéo (voix + musique
                incluses). La légende et les hashtags se remplissent à droite.
              </p>
            </div>
          ) : (
          <>
          {imageUrl ? (
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt="Mon visuel"
                className="aspect-square w-full max-w-xs rounded-2xl border border-plum/10 object-cover"
              />
              <button
                onClick={() => setImageUrl("")}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Retirer l&apos;image
              </button>
            </div>
          ) : (
            <label
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-plum/20 bg-ivory px-6 py-8 text-center text-sm font-semibold text-plum-700 hover:border-pink hover:text-pink ${
                busy !== null ? "pointer-events-none opacity-40" : ""
              }`}
            >
              {busy === "image" ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <ImageIcon size={20} />
              )}
              Téléverser mon image
              <span className="text-xs font-normal text-plum-700/50">
                JPG ou PNG — converti et optimisé automatiquement
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  setError("");
                  setBusy("image");
                  try {
                    setImageUrl(await uploadOwnImage(f));
                  } catch (err) {
                    setError(String(err instanceof Error ? err.message : err));
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </label>
          )}

          {/* Option B : générer le visuel par IA à partir d'une description */}
          <div className="rounded-2xl border border-plum/10 bg-ivory/60 p-3">
            <Field label="Ou génère l'image par IA — décris le visuel souhaité">
              <textarea
                className="ss-input min-h-16"
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="ex : bureau moderne lumineux, ordinateur et café, photo professionnelle (anglais conseillé)"
              />
            </Field>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={doImage}
                disabled={!imageConfigured || !imagePrompt || busy !== null}
                className="inline-flex items-center gap-2 rounded-full border border-plum/15 px-5 py-2.5 text-sm font-semibold text-plum-700 hover:border-pink hover:text-pink disabled:opacity-40"
              >
                {busy === "image" ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
                Générer le visuel par IA
              </button>
              {!imageConfigured && (
                <span className="text-xs text-plum-700/60">
                  Nécessite une clé image (Replicate / Gemini / Stability).
                </span>
              )}
            </div>
          </div>

          </>
          )}

          <Field label="Cible">
            <select className="ss-input" value={segment} onChange={(e) => setSegment(e.target.value as MarketingSegment)}>
              {SEGMENTS.map((s) => (
                <option key={s} value={s}>
                  {SEGMENT_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Réseau">
            <select className="ss-input" value={network} onChange={(e) => setNetwork(e.target.value as MarketingNetwork)}>
              {NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {NETWORK_LABELS[n]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Thème / sujet (optionnel si image)">
            <input
              className="ss-input"
              value={thematic}
              placeholder="Laisse vide : l'IA déduit du visuel"
              onChange={(e) => setThematic(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ton">
              <select className="ss-input" value={tone} onChange={(e) => setTone(e.target.value)}>
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Objectif">
              <input className="ss-input" value={objective} onChange={(e) => setObjective(e.target.value)} />
            </Field>
          </div>
          {campaigns.length > 0 && (
            <Field label="Campagne (optionnel)">
              <select className="ss-input" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                <option value="">— Aucune —</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <button
            onClick={doGenerate}
            disabled={!aiConfigured || busy !== null}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-plum-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy === "text" ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
            {imageUrl && mediaType !== "reel"
              ? "Générer les textes depuis l'image"
              : "Générer avec l'IA"}
          </button>
        </div>
      </div>

      {/* Contenu */}
      <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
        <h2 className="font-heading text-lg font-bold text-plum-900">2. Contenu</h2>
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>
        )}

        {gen && gen.accroches.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-plum-400">
              Accroches suggérées
            </p>
            <div className="mt-2 space-y-1.5">
              {gen.accroches.map((a, i) => (
                <button
                  key={i}
                  onClick={() => setCaption(a + "\n\n" + caption)}
                  className="block w-full rounded-lg border border-plum/10 bg-ivory px-3 py-2 text-left text-sm text-plum-800 hover:border-pink"
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 space-y-4">
          <Field label={`Légende (${caption.length} car.)`}>
            <textarea
              className="ss-input min-h-28"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ta légende…"
            />
          </Field>
          <Field label="Hashtags (séparés par des espaces)">
            <input className="ss-input" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
          </Field>
          <Field label="Appel à l'action">
            <input className="ss-input" value={cta} onChange={(e) => setCta(e.target.value)} />
          </Field>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => doSave("draft")}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-full border border-plum/15 px-5 py-2.5 text-sm font-semibold text-plum-700 hover:border-pink disabled:opacity-40"
            >
              {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Brouillon
            </button>
            <button
              onClick={() => doSave("pending_validation")}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-semibold text-white hover:-translate-y-0.5 disabled:opacity-40"
            >
              <Send size={15} /> Envoyer en validation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Publications ─────────────────────────── */

function Posts({
  posts,
  igConfigured,
  onChange,
}: {
  posts: MarketingPost[];
  igConfigured: boolean;
  onChange: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<PostStatus | "all">("all");
  const list = posts.filter((p) => filter === "all" || p.status === filter);
  const statuses: (PostStatus | "all")[] = [
    "all",
    "draft",
    "pending_validation",
    "approved",
    "scheduled",
    "published",
    "rejected",
  ];
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        {statuses.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filter === s
                ? "bg-plum-900 text-white"
                : "border border-plum/15 bg-white text-plum-700"
            }`}
          >
            {s === "all" ? "Tout" : STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty label="Aucune publication ici." />
      ) : (
        <div className="space-y-4">
          {list.map((p) => (
            <PostCard key={p.id} post={p} igConfigured={igConfigured} onChange={onChange} />
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({
  post,
  igConfigured,
  onChange,
}: {
  post: MarketingPost;
  igConfigured: boolean;
  onChange: () => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedAt, setSchedAt] = useState("");
  const sc = STATUS_COLORS[post.status];

  function run(fn: () => Promise<unknown>) {
    start(async () => {
      try {
        await fn();
        await onChange();
      } catch (e) {
        alert(String(e instanceof Error ? e.message : e));
      }
    });
  }

  const fullText = [post.caption, post.cta, post.hashtags?.join(" ")]
    .filter(Boolean)
    .join("\n\n");

  return (
    <article className="rounded-2xl border border-plum/10 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="rounded-full px-2.5 py-1 text-xs font-bold text-white"
          style={{ backgroundColor: NETWORK_COLORS[post.network] }}
        >
          {NETWORK_LABELS[post.network]}
        </span>
        <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-plum-700">
          {SEGMENT_LABELS[post.segment]}
        </span>
        {post.media_type && post.media_type !== "feed" && (
          <span className="rounded-full border border-pink/30 bg-pink/5 px-2.5 py-1 text-xs font-bold text-pink-dark">
            {MEDIA_TYPE_LABELS[post.media_type]}
            {post.media_type === "carousel" && post.image_urls
              ? ` · ${post.image_urls.length}`
              : ""}
          </span>
        )}
        <span
          className="rounded-full px-2.5 py-1 text-xs font-bold"
          style={{ backgroundColor: sc.bg, color: sc.color }}
        >
          {STATUS_LABELS[post.status]}
        </span>
        {post.scheduled_at && (
          <span className="inline-flex items-center gap-1 text-xs text-plum-700/60">
            <Clock size={12} /> {new Date(post.scheduled_at).toLocaleString("fr-FR")}
          </span>
        )}
      </div>

      <div className="mt-3 flex gap-4">
        {post.image_url && post.media_type === "reel" ? (
          <video
            src={post.image_url}
            muted
            playsInline
            className="h-24 w-24 shrink-0 rounded-xl border border-plum/10 bg-black object-cover"
          />
        ) : post.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.image_url}
            alt=""
            className="h-24 w-24 shrink-0 rounded-xl border border-plum/10 object-cover"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-wrap text-sm text-plum-800">{post.caption}</p>
          {post.hashtags && post.hashtags.length > 0 && (
            <p className="mt-1 text-xs text-pink-dark">{post.hashtags.join(" ")}</p>
          )}
          {post.rejected_reason && (
            <p className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700">
              Refusé : {post.rejected_reason}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-plum/5 pt-3">
        <button
          onClick={() => {
            navigator.clipboard.writeText(fullText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="btn-ghost"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} Copier
        </button>

        {(post.status === "draft" || post.status === "rejected") && (
          <button
            onClick={() => run(() => submitForValidation(post.id))}
            disabled={pending}
            className="btn-ghost"
          >
            <Send size={14} /> Valider
          </button>
        )}

        {post.status !== "published" && (
          <button onClick={() => setSchedOpen((v) => !v)} className="btn-ghost">
            <CalendarDays size={14} /> Programmer
          </button>
        )}

        {post.status !== "published" && (
          <label
            className={`btn-ghost cursor-pointer ${
              pending ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <ImageIcon size={14} /> {post.image_url ? "Changer l'image" : "Ajouter une image"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  run(async () => {
                    const url = await uploadOwnImage(f);
                    await updateMarketingPost(post.id, { image_url: url });
                  });
              }}
            />
          </label>
        )}

        {post.status !== "published" && (
          <button
            onClick={() => run(() => markPublished(post.id))}
            disabled={pending}
            className="btn-ghost"
          >
            <CheckCircle2 size={14} /> Marquer publié
          </button>
        )}

        <button
          onClick={() => {
            if (confirm("Supprimer cette publication ?")) run(() => deleteMarketingPost(post.id));
          }}
          disabled={pending}
          className="btn-ghost ml-auto text-red-600"
        >
          <Trash2 size={14} /> Supprimer
        </button>
      </div>

      {schedOpen && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-ivory p-3">
          <input
            type="datetime-local"
            value={schedAt}
            onChange={(e) => setSchedAt(e.target.value)}
            className="ss-input max-w-xs"
          />
          <button
            onClick={() =>
              schedAt &&
              run(async () => {
                await schedulePost(post.id, new Date(schedAt).toISOString());
                setSchedOpen(false);
              })
            }
            disabled={!schedAt || pending}
            className="inline-flex items-center gap-2 rounded-full bg-plum-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Enregistrer
          </button>
          <p className="w-full text-xs text-plum-700/60">
            Les posts Instagram programmés sont publiés automatiquement (passage
            quotidien le matin). Les autres réseaux restent à publier à la main.
          </p>
        </div>
      )}
    </article>
  );
}

/* ─────────────────────────── Calendrier ─────────────────────────── */

function Calendar({ posts }: { posts: MarketingPost[] }) {
  const [ref, setRef] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [preview, setPreview] = useState<MarketingPost | null>(null);
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7; // lundi=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const byDay = useMemo(() => {
    const map = new Map<number, MarketingPost[]>();
    for (const p of posts) {
      const d = p.scheduled_at ?? p.published_at;
      if (!d) continue;
      const dt = new Date(d);
      if (dt.getFullYear() === year && dt.getMonth() === month) {
        const day = dt.getDate();
        map.set(day, [...(map.get(day) ?? []), p]);
      }
    }
    return map;
  }, [posts, year, month]);

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => setRef(new Date(year, month - 1, 1))} className="btn-ghost">
          ← Précédent
        </button>
        <h2 className="font-heading text-lg font-bold capitalize text-plum-900">
          {ref.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
        </h2>
        <button onClick={() => setRef(new Date(year, month + 1, 1))} className="btn-ghost">
          Suivant →
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-plum-400">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => (
          <div
            key={i}
            className={`min-h-20 rounded-lg border p-1 text-left ${
              day ? "border-plum/10 bg-ivory" : "border-transparent"
            }`}
          >
            {day && (
              <>
                <span className="text-xs font-semibold text-plum-700">{day}</span>
                <div className="mt-0.5 space-y-0.5">
                  {(byDay.get(day) ?? []).slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPreview(p)}
                      title="Cliquer pour prévisualiser"
                      className="block w-full cursor-pointer truncate rounded px-1 py-0.5 text-left text-[0.65rem] font-medium text-white transition hover:opacity-80"
                      style={{ backgroundColor: NETWORK_COLORS[p.network] }}
                    >
                      {p.caption ?? NETWORK_LABELS[p.network]}
                    </button>
                  ))}
                  {(byDay.get(day)?.length ?? 0) > 3 && (
                    <span className="px-1 text-[0.6rem] font-semibold text-plum-400">
                      +{(byDay.get(day)?.length ?? 0) - 3}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      {preview && <PreviewModal post={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

/* ───────────────────── Prévisualisation publication ───────────────────── */

function PreviewModal({ post, onClose }: { post: MarketingPost; onClose: () => void }) {
  const isReel = post.media_type === "reel";
  const videoUrl = isReel ? post.image_url ?? post.image_urls?.[0] ?? null : null;
  const images: string[] = isReel
    ? []
    : post.media_type === "carousel"
      ? post.image_urls ?? []
      : [post.image_url ?? post.image_urls?.[0]].filter((v): v is string => !!v);
  const when = post.scheduled_at ?? post.published_at;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-plum-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-2.5 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: NETWORK_COLORS[post.network] }}
            >
              {NETWORK_LABELS[post.network]}
            </span>
            <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-plum-700">
              {MEDIA_TYPE_LABELS[post.media_type]}
              {post.media_type === "carousel" && ` · ${images.length}`}
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: STATUS_COLORS[post.status].bg,
                color: STATUS_COLORS[post.status].color,
              }}
            >
              {STATUS_LABELS[post.status]}
            </span>
          </div>
          <button onClick={onClose} className="btn-ghost shrink-0" aria-label="Fermer">
            <XCircle size={18} />
          </button>
        </div>

        {when && (
          <p className="mb-3 flex items-center gap-1.5 text-sm text-plum-500">
            <CalendarDays size={14} />
            {new Date(when).toLocaleString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}

        {isReel && videoUrl && (
          <div className="mb-4 flex justify-center">
            <video
              src={videoUrl}
              controls
              playsInline
              className="max-h-[60vh] rounded-2xl bg-black"
            />
          </div>
        )}

        {images.length > 0 && (
          <div
            className={
              images.length > 1
                ? "mb-4 flex snap-x gap-2 overflow-x-auto pb-1"
                : "mb-4"
            }
          >
            {images.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt={`Visuel ${i + 1}`}
                className={`${
                  images.length > 1 ? "h-64 w-64 shrink-0 snap-start" : "w-full"
                } rounded-2xl object-cover`}
              />
            ))}
          </div>
        )}

        {post.title && (
          <h3 className="mb-1 font-heading text-base font-bold text-plum-900">{post.title}</h3>
        )}
        {post.caption && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-plum-700">{post.caption}</p>
        )}
        {post.hashtags && post.hashtags.length > 0 && (
          <p className="mt-2 text-sm font-medium text-pink">
            {post.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}
          </p>
        )}
        {post.cta && (
          <p className="mt-3 rounded-xl bg-ivory px-3 py-2 text-sm font-semibold text-plum-800">
            👉 {post.cta}
          </p>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── Validation ─────────────────────────── */

function Validation({
  posts,
  igConfigured,
  onChange,
}: {
  posts: MarketingPost[];
  igConfigured: boolean;
  onChange: () => Promise<void>;
}) {
  const [pending, start] = useTransition();

  function run(fn: () => Promise<unknown>) {
    start(async () => {
      try {
        await fn();
        await onChange();
      } catch (e) {
        alert(String(e instanceof Error ? e.message : e));
      }
    });
  }

  if (posts.length === 0) return <Empty label="Aucune publication en attente de validation." />;

  return (
    <div className="space-y-4">
      {posts.map((p) => (
        <article key={p.id} className="rounded-2xl border border-plum/10 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-2.5 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: NETWORK_COLORS[p.network] }}
            >
              {NETWORK_LABELS[p.network]}
            </span>
            <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-plum-700">
              {SEGMENT_LABELS[p.segment]}
            </span>
          </div>
          <div className="mt-3 flex gap-4">
            {p.image_url && p.media_type === "reel" ? (
              <video src={p.image_url} muted playsInline className="h-24 w-24 shrink-0 rounded-xl bg-black object-cover" />
            ) : p.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.image_url} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" />
            ) : null}
            <div>
              <p className="whitespace-pre-wrap text-sm text-plum-800">{p.caption}</p>
              {p.hashtags && (
                <p className="mt-1 text-xs text-pink-dark">{p.hashtags.join(" ")}</p>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-plum/5 pt-3">
            <button
              onClick={() =>
                run(async () => {
                  const r = await approvePost(p.id);
                  if (r.published) alert("Publié sur Instagram ✅");
                })
              }
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              <CheckCircle2 size={15} />
              {p.network === "instagram" && p.image_url && igConfigured
                ? "Approuver & publier"
                : "Approuver"}
            </button>
            <button
              onClick={() => {
                const reason = prompt("Motif du refus ?");
                if (reason) run(() => rejectPost(p.id, reason));
              }}
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-full border border-plum/15 px-5 py-2.5 text-sm font-semibold text-red-600 disabled:opacity-40"
            >
              <XCircle size={15} /> Refuser
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

/* ─────────────────────────── Réseaux ─────────────────────────── */

function Networks({
  accounts,
  igConfigured,
  onChange,
}: {
  accounts: MarketingSocialAccount[];
  igConfigured: boolean;
  onChange: () => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const [network, setNetwork] = useState<MarketingNetwork>("instagram");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  function run(fn: () => Promise<unknown>) {
    start(async () => {
      try {
        await fn();
        await onChange();
      } catch (e) {
        alert(String(e instanceof Error ? e.message : e));
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
        <h2 className="font-heading text-lg font-bold text-plum-900">
          Comptes connectés
        </h2>
        {accounts.length === 0 ? (
          <p className="mt-3 text-sm text-plum-700/60">Aucun compte enregistré.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {accounts.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-3 rounded-xl border border-plum/10 p-3"
              >
                <span
                  className="grid h-9 w-9 place-items-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: NETWORK_COLORS[a.network] }}
                >
                  {NETWORK_LABELS[a.network].slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-plum-900">
                    {a.account_name || NETWORK_LABELS[a.network]}
                  </span>
                  {a.profile_url && (
                    <a
                      href={a.profile_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-pink-dark hover:underline"
                    >
                      {a.profile_url} <ExternalLink size={11} />
                    </a>
                  )}
                </span>
                <button
                  onClick={() => run(() => deleteSocialAccount(a.id))}
                  disabled={pending}
                  className="text-plum-400 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card">
        <h2 className="font-heading text-lg font-bold text-plum-900">Ajouter un compte</h2>
        <div className="mt-4 space-y-4">
          <Field label="Réseau">
            <select className="ss-input" value={network} onChange={(e) => setNetwork(e.target.value as MarketingNetwork)}>
              {NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {NETWORK_LABELS[n]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nom du compte">
            <input className="ss-input" value={name} placeholder="@groupesmartsolutions" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Lien du profil">
            <input className="ss-input" value={url} placeholder="https://instagram.com/…" onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <button
            onClick={() =>
              run(async () => {
                await upsertSocialAccount({ network, account_name: name, profile_url: url });
                setName("");
                setUrl("");
              })
            }
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus size={15} /> Ajouter
          </button>
        </div>
        <div className="mt-6 rounded-xl bg-ivory p-4 text-xs text-plum-700/70">
          <strong className="text-plum-900">Publication automatique Instagram :</strong>{" "}
          {igConfigured
            ? "activée ✅"
            : "non configurée. Renseigne INSTAGRAM_ACCESS_TOKEN et INSTAGRAM_BUSINESS_ACCOUNT_ID dans Vercel pour publier directement depuis l'onglet Validation."}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Campagnes ─────────────────────────── */

function Campaigns({
  campaigns,
  onChange,
}: {
  campaigns: MarketingCampaign[];
  onChange: () => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [objective, setObjective] = useState("");
  const [open, setOpen] = useState(false);

  function run(fn: () => Promise<unknown>) {
    start(async () => {
      try {
        await fn();
        await onChange();
      } catch (e) {
        alert(String(e instanceof Error ? e.message : e));
      }
    });
  }

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-semibold text-white"
      >
        <Plus size={15} /> Nouvelle campagne
      </button>

      {open && (
        <div className="mt-4 rounded-2xl border border-plum/10 bg-white p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom">
              <input className="ss-input" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Objectif">
              <input className="ss-input" value={objective} onChange={(e) => setObjective(e.target.value)} />
            </Field>
          </div>
          <button
            onClick={() =>
              name.trim() &&
              run(async () => {
                await createCampaign({ name, objective });
                setName("");
                setObjective("");
                setOpen(false);
              })
            }
            disabled={!name.trim() || pending}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-plum-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Créer
          </button>
        </div>
      )}

      <div className="mt-6">
        {campaigns.length === 0 ? (
          <Empty label="Aucune campagne." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {campaigns.map((c) => (
              <article key={c.id} className="rounded-2xl border border-plum/10 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-heading text-base font-bold text-plum-900">{c.name}</h3>
                    {c.objective && (
                      <p className="mt-1 text-sm text-plum-700/70">{c.objective}</p>
                    )}
                  </div>
                  <button
                    onClick={() =>
                      confirm("Supprimer cette campagne ?") && run(() => deleteCampaign(c.id))
                    }
                    disabled={pending}
                    className="text-plum-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── Helpers UI ─────────────────────────── */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-plum-400">
        {label}
      </span>
      {children}
    </label>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-plum/20 bg-white/50 p-10 text-center text-sm text-plum-400">
      {label}
    </div>
  );
}
