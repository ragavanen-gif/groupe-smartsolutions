"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff, requireAdmin, getProfile, type Profile } from "@/lib/auth";
import { site } from "@/lib/utils";
import { renderEmail, emailButton } from "@/lib/email";
import type {
  Project,
  ProjectStatus,
  ProjectDocument,
  ProjectMessage,
  ProjectEvent,
} from "./types";

const BUCKET = "project-documents";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_ORIGIN ||
    "https://groupesmartsolutions.fr"
  );
}

/** Lien de confirmation géré par notre route /callback (flux token_hash). */
function confirmLink(
  props: { hashed_token?: string | null; verification_type?: string | null } | null | undefined,
  callbackPath: string,
  next: string
): string | null {
  const hash = props?.hashed_token;
  if (!hash) return null;
  const type = props?.verification_type || "recovery";
  const u = new URL(`${siteUrl()}${callbackPath}`);
  u.searchParams.set("token_hash", hash);
  u.searchParams.set("type", type);
  u.searchParams.set("next", next);
  return u.toString();
}

// ── Lecture ────────────────────────────────────────────────────────────────

/** Liste des projets visibles par l'utilisateur (RLS fait le filtrage). */
export async function listProjects(status?: ProjectStatus | "all"): Promise<Project[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("projects").select("*").order("created_at", { ascending: false });
  if (status && status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as Project[]) ?? [];
}

export async function getProject(id: string): Promise<Project | null> {
  await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  return (data as Project) ?? null;
}

export async function listDocuments(projectId: string): Promise<ProjectDocument[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_documents")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  return (data as ProjectDocument[]) ?? [];
}

export async function listMessages(projectId: string): Promise<ProjectMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_messages")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });
  return (data as ProjectMessage[]) ?? [];
}

/** Chargés de projet assignables (role manager). Admin uniquement. */
export async function listManagers(): Promise<Pick<Profile, "id" | "full_name" | "email">[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "manager")
    .order("full_name", { ascending: true });
  return (data as Pick<Profile, "id" | "full_name" | "email">[]) ?? [];
}

// ── Écritures CRM ─────────────────────────────────────────────────────────

export async function updateProjectStatus(id: string, status: ProjectStatus) {
  const me = await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  await logEvent(id, "status", `Statut changé en « ${status} »`, me.id);
  revalidatePath(`/admin/projets/${id}`);
  revalidatePath("/admin/projets");
}

export async function assignManager(id: string, managerId: string | null) {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ assigned_manager_id: managerId, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  await logEvent(id, "assign", managerId ? "Projet assigné à un chargé de projet" : "Assignation retirée", me.id);
  revalidatePath(`/admin/projets/${id}`);
  revalidatePath("/admin/projets");
}

export async function postMessage(projectId: string, body: string) {
  const me = await getProfile();
  if (!me) throw new Error("Non authentifié.");
  const clean = body.trim();
  if (!clean) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("project_messages")
    .insert({ project_id: projectId, sender_id: me.id, body: clean.slice(0, 5000) });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/projets/${projectId}`);
  revalidatePath(`/espace/projet/${projectId}`);
}

// ── Documents ───────────────────────────────────────────────────────────────

export async function uploadDocument(formData: FormData) {
  await requireStaff();
  const projectId = String(formData.get("projectId") || "");
  const file = formData.get("file");
  if (!projectId || !(file instanceof File) || file.size === 0) {
    throw new Error("Fichier manquant.");
  }
  if (file.size > 25 * 1024 * 1024) throw new Error("Fichier trop volumineux (max 25 Mo).");

  const supabase = await createClient();
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `projects/${projectId}/${Date.now()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, buffer, { contentType: file.type || "application/octet-stream", upsert: false });
  if (upErr) throw new Error(upErr.message);

  const me = await getProfile();
  const { error } = await supabase.from("project_documents").insert({
    project_id: projectId,
    name: file.name,
    path,
    size: file.size,
    mime: file.type || null,
    uploaded_by: me?.id ?? null,
  });
  if (error) throw new Error(error.message);
  await logEvent(projectId, "document", `Document ajouté : ${file.name}`, me?.id);
  revalidatePath(`/admin/projets/${projectId}`);
  revalidatePath(`/espace/projet/${projectId}`);
}

export async function deleteDocument(docId: string, path: string, projectId: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.storage.from(BUCKET).remove([path]);
  const { error } = await supabase.from("project_documents").delete().eq("id", docId);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/projets/${projectId}`);
  revalidatePath(`/espace/projet/${projectId}`);
}

/** URL signée (lecture) pour télécharger un document. */
export async function getDocumentUrl(path: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
  return data?.signedUrl ?? null;
}

// ── Invitation client ─────────────────────────────────────────────────────

export type InviteResult = { ok: boolean; emailSent: boolean; actionLink?: string; message: string };

export async function inviteClient(projectId: string): Promise<InviteResult> {
  const me = await requireStaff();
  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id, client_email, client_name, client_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || !project.client_email) {
    throw new Error("Email du client manquant sur le projet.");
  }

  const admin = createAdminClient();
  const redirectTo = `${siteUrl()}/espace/callback?next=/espace/activer`;
  const alreadyLinked = Boolean(project.client_id);

  // Invite (crée le compte si besoin) ou renvoie un lien de connexion.
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: alreadyLinked ? "recovery" : "invite",
    email: project.client_email,
    options: { redirectTo },
  });

  // Si le compte existe déjà alors qu'on tentait une invitation, repli en recovery.
  let props = linkData?.properties;
  let userId = linkData?.user?.id;
  if (linkErr || !props?.hashed_token) {
    const retry = await admin.auth.admin.generateLink({
      type: "recovery",
      email: project.client_email,
      options: { redirectTo },
    });
    if (retry.error) throw new Error(retry.error.message);
    props = retry.data?.properties;
    userId = retry.data?.user?.id;
  }
  const actionLink = confirmLink(props, "/espace/callback", "/espace/activer");
  if (!userId || !actionLink) throw new Error("Impossible de générer le lien d'activation.");

  // Rôle client + rattachement du projet.
  await admin
    .from("profiles")
    .update({ role: "client", full_name: project.client_name, email: project.client_email })
    .eq("id", userId);
  await admin
    .from("projects")
    .update({ client_id: userId, invited_at: new Date().toISOString() })
    .eq("id", projectId);

  // Email via Resend si configuré.
  let emailSent = false;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: project.client_email,
        subject: "Votre espace projet — Groupe Smart Solutions",
        html: renderEmail({
          title: `Bienvenue${project.client_name ? `, ${escapeHtml(project.client_name)}` : ""} 👋`,
          preheader: "Votre espace de suivi de projet est prêt.",
          body: `
            <p style="margin:0 0 8px;">Votre espace de suivi de projet est prêt. Vous pourrez y suivre l'avancement, consulter vos documents et échanger avec votre interlocuteur.</p>
            <p style="margin:0 0 8px;">Cliquez ci-dessous pour activer votre accès et définir votre mot de passe :</p>
            ${emailButton("Activer mon espace", actionLink)}
            <p style="margin:0;font-size:13px;color:#9a7f9a;">Ou copiez ce lien dans votre navigateur :<br /><span style="word-break:break-all;">${actionLink}</span></p>
          `,
          footnote: "Si vous n'attendiez pas cet email, vous pouvez l'ignorer.",
        }),
      });
      emailSent = true;
    } catch (e) {
      console.error("[inviteClient] email error:", e);
    }
  }

  await logEvent(projectId, "invite", "Invitation envoyée au client", me.id);
  revalidatePath(`/admin/projets/${projectId}`);

  return {
    ok: true,
    emailSent,
    actionLink: emailSent ? undefined : actionLink,
    message: emailSent
      ? "Invitation envoyée par email au client."
      : "Lien d'activation généré (email non configuré) — à transmettre au client.",
  };
}

// ── Journal ─────────────────────────────────────────────────────────────────

async function logEvent(projectId: string, type: string, label: string, actorId?: string | null) {
  try {
    const supabase = await createClient();
    await supabase
      .from("project_events")
      .insert({ project_id: projectId, type, label, actor_id: actorId ?? null });
  } catch {
    // non bloquant
  }
}

export async function listEvents(projectId: string): Promise<ProjectEvent[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_events")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as ProjectEvent[]) ?? [];
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
