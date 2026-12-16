"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  requireAdmin,
  requireStaff,
  requireSuperAdmin,
  isAdminRole,
  type Profile,
  type Role,
} from "@/lib/auth";
import { site } from "@/lib/utils";
import { renderEmail, emailButton } from "@/lib/email";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_ORIGIN ||
    "https://groupesmartsolutions.fr"
  );
}

/**
 * Construit un lien de confirmation que notre route /callback sait traiter
 * (flux token_hash + verifyOtp), au lieu du lien brut de Supabase qui renvoie
 * les jetons dans le fragment d'URL (illisible côté serveur).
 */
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

/**
 * Demande publique de réinitialisation de mot de passe (formulaire "mot de
 * passe oublié"). Envoie un lien fiable (token_hash) via Resend. Renvoie
 * toujours { ok: true } pour ne pas révéler l'existence d'un compte.
 */
export async function requestPasswordReset(input: {
  email: string;
  scope: "admin" | "client";
}): Promise<{ ok: true }> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: true };

  const callbackPath = input.scope === "client" ? "/espace/callback" : "/admin/callback";
  const next = input.scope === "client" ? "/espace/activer" : "/admin/reset";

  try {
    const admin = createAdminClient();
    const redirectTo = `${siteUrl()}${callbackPath}?next=${next}`;
    const { data } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo },
    });
    const link = confirmLink(data?.properties, callbackPath, next);
    const apiKey = process.env.RESEND_API_KEY;
    if (link && apiKey) {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: email,
        subject: "Réinitialisation de votre mot de passe — Groupe Smart Solutions",
        html: renderEmail({
          title: "Réinitialisation de mot de passe",
          preheader: "Définissez un nouveau mot de passe pour votre compte.",
          body: `
            <p style="margin:0 0 8px;">Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous pour en définir un nouveau :</p>
            ${emailButton("Définir un nouveau mot de passe", link)}
            <p style="margin:0;font-size:13px;color:#9a7f9a;">Ou copiez ce lien dans votre navigateur :<br /><span style="word-break:break-all;">${link}</span></p>
          `,
          footnote: "Ce lien est valable un temps limité. Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet email.",
        }),
      });
    }
  } catch (e) {
    console.error("[requestPasswordReset] error:", e);
  }
  return { ok: true };
}

/** Liste des comptes staff (super_admin/admin/manager). Admin uniquement. */
export async function listStaff(): Promise<Profile[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .in("role", ["super_admin", "admin", "manager"])
    .order("created_at", { ascending: true });
  return (data as Profile[]) ?? [];
}

export type CreateStaffResult = {
  ok: boolean;
  emailSent: boolean;
  actionLink?: string;
  message: string;
};

/** Crée un compte gestionnaire ou admin et envoie l'invitation. Super admin uniquement. */
export async function createStaff(input: {
  email: string;
  fullName: string;
  role: Extract<Role, "admin" | "manager">;
}): Promise<CreateStaffResult> {
  await requireSuperAdmin();

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const role = input.role === "admin" ? "admin" : "manager";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide.");
  if (!fullName) throw new Error("Nom requis.");

  const admin = createAdminClient();
  const redirectTo = `${siteUrl()}/admin/callback?next=/admin/reset`;

  // Crée le compte (si besoin) et génère un lien d'activation.
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { redirectTo, data: { full_name: fullName } },
  });

  let props = linkData?.properties;
  let userId = linkData?.user?.id;
  if (linkErr || !props?.hashed_token) {
    // Compte déjà existant → lien de récupération.
    const retry = await admin.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } });
    if (retry.error) throw new Error(retry.error.message);
    props = retry.data?.properties;
    userId = retry.data?.user?.id;
  }
  const actionLink = confirmLink(props, "/admin/callback", "/admin/reset");
  if (!userId || !actionLink) throw new Error("Impossible de créer le compte.");

  // Applique le rôle + infos.
  const { error: upErr } = await admin
    .from("profiles")
    .update({ role, full_name: fullName, email })
    .eq("id", userId);
  if (upErr) throw new Error(upErr.message);

  // Email via Resend si configuré.
  let emailSent = false;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: email,
        subject: "Votre accès — Administration Groupe Smart Solutions",
        html: renderEmail({
          title: "Bienvenue dans l'équipe 👋",
          preheader: "Activez votre compte et définissez votre mot de passe.",
          body: `
            <p style="margin:0 0 8px;">Un accès <strong>${role === "admin" ? "administrateur" : "gestionnaire"}</strong> a été créé pour vous sur l'espace d'administration du Groupe Smart Solutions.</p>
            <p style="margin:0 0 8px;">Cliquez ci-dessous pour activer votre compte et définir votre mot de passe :</p>
            ${emailButton("Activer mon compte", actionLink)}
            <p style="margin:0;font-size:13px;color:#9a7f9a;">Ou copiez ce lien dans votre navigateur :<br /><span style="word-break:break-all;">${actionLink}</span></p>
          `,
          footnote: "Si vous n'attendiez pas cet email, vous pouvez l'ignorer.",
        }),
      });
      emailSent = true;
    } catch (e) {
      console.error("[createStaff] email error:", e);
    }
  }

  revalidatePath("/admin/equipe");
  return {
    ok: true,
    emailSent,
    actionLink: emailSent ? undefined : actionLink,
    message: emailSent
      ? "Invitation envoyée par email."
      : "Compte créé (email non configuré) — transmettez le lien d'activation.",
  };
}

/** Change le rôle d'un compte staff. Super admin uniquement. */
export async function updateStaffRole(userId: string, role: Role) {
  const me = await requireSuperAdmin();
  if (userId === me.id) throw new Error("Vous ne pouvez pas changer votre propre rôle.");
  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/equipe");
}

/** Modifie les informations d'un compte (nom, email, rôle). Super admin uniquement. */
export async function updateStaff(
  userId: string,
  input: { fullName?: string; email?: string; role?: Extract<Role, "admin" | "manager"> }
): Promise<void> {
  const me = await requireSuperAdmin();
  const admin = createAdminClient();

  const profileUpdate: Record<string, unknown> = {};

  if (typeof input.fullName === "string") {
    const fullName = input.fullName.trim();
    if (!fullName) throw new Error("Le nom ne peut pas être vide.");
    profileUpdate.full_name = fullName;
  }

  let newEmail: string | undefined;
  if (typeof input.email === "string" && input.email.trim()) {
    newEmail = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw new Error("Email invalide.");
    profileUpdate.email = newEmail;
  }

  if (input.role) {
    if (userId === me.id) throw new Error("Vous ne pouvez pas changer votre propre rôle.");
    if (input.role !== "admin" && input.role !== "manager") throw new Error("Rôle invalide.");
    profileUpdate.role = input.role;
  }

  if (!Object.keys(profileUpdate).length) return;

  // Met à jour l'email de connexion (auth) si changé.
  if (newEmail) {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      email: newEmail,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
  }

  const { error } = await admin.from("profiles").update(profileUpdate).eq("id", userId);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/equipe");
}

/** Supprime définitivement un compte. Super admin uniquement. */
export async function deleteStaff(userId: string): Promise<void> {
  const me = await requireSuperAdmin();
  if (userId === me.id) throw new Error("Vous ne pouvez pas supprimer votre propre compte.");
  const admin = createAdminClient();
  // La suppression du compte auth supprime le profil (cascade) et délie
  // automatiquement les projets/messages (on delete set null).
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/equipe");
}

export type ResetResult = {
  ok: boolean;
  emailSent: boolean;
  actionLink?: string;
  message: string;
};

/**
 * Envoie un email de réinitialisation de mot de passe au compte.
 * - Compte staff : réservé aux admins (super_admin / admin).
 * - Compte client : admins, ou le manager auquel le client est rattaché.
 */
export async function sendPasswordReset(userId: string): Promise<ResetResult> {
  const me = await requireStaff();
  const admin = createAdminClient();

  const { data: prof } = await admin
    .from("profiles")
    .select("email, role")
    .eq("id", userId)
    .maybeSingle();
  const email = prof?.email;
  if (!email) throw new Error("Email introuvable pour ce compte.");

  const isClient = prof?.role === "client";

  // Contrôle d'accès.
  if (isClient) {
    if (!isAdminRole(me.role)) {
      const { count } = await admin
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("client_id", userId)
        .eq("assigned_manager_id", me.id);
      if (!count) throw new Error("Ce client n'est pas rattaché à vos projets.");
    }
  } else if (!isAdminRole(me.role)) {
    throw new Error("Accès refusé.");
  }

  const redirectTo = isClient
    ? `${siteUrl()}/espace/callback?next=/espace/activer`
    : `${siteUrl()}/admin/callback?next=/admin/reset`;

  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo },
  });
  const callbackPath = isClient ? "/espace/callback" : "/admin/callback";
  const next = isClient ? "/espace/activer" : "/admin/reset";
  const actionLink = confirmLink(data?.properties, callbackPath, next);
  if (error || !actionLink) throw new Error(error?.message || "Impossible de générer le lien.");

  let emailSent = false;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: email,
        subject: "Réinitialisation de votre mot de passe — Groupe Smart Solutions",
        html: renderEmail({
          title: "Réinitialisation de mot de passe",
          preheader: "Définissez un nouveau mot de passe pour votre compte.",
          body: `
            <p style="margin:0 0 8px;">Une réinitialisation de votre mot de passe a été demandée. Cliquez ci-dessous pour en définir un nouveau :</p>
            ${emailButton("Réinitialiser mon mot de passe", actionLink)}
            <p style="margin:0;font-size:13px;color:#9a7f9a;">Ou copiez ce lien dans votre navigateur :<br /><span style="word-break:break-all;">${actionLink}</span></p>
          `,
          footnote: "Ce lien est valable un temps limité. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.",
        }),
      });
      emailSent = true;
    } catch (e) {
      console.error("[sendPasswordReset] email error:", e);
    }
  }

  return {
    ok: true,
    emailSent,
    actionLink: emailSent ? undefined : actionLink,
    message: emailSent
      ? "Email de réinitialisation envoyé."
      : "Lien de réinitialisation généré (email non configuré) — à transmettre.",
  };
}

/* ------------------------------------------------------------------ */
/* Gestion des comptes CLIENTS (super_admin + admin)                   */
/* ------------------------------------------------------------------ */

/**
 * Liste des comptes clients. Staff uniquement.
 * - super_admin / admin : tous les clients.
 * - manager (chargé de projet) : uniquement les clients rattachés à ses projets.
 */
export async function listClients(): Promise<Profile[]> {
  const me = await requireStaff();
  const admin = createAdminClient();

  if (isAdminRole(me.role)) {
    const { data } = await admin
      .from("profiles")
      .select("*")
      .eq("role", "client")
      .order("created_at", { ascending: false });
    return (data as Profile[]) ?? [];
  }

  // Manager : clients rattachés à ses projets assignés.
  const { data: projs } = await admin
    .from("projects")
    .select("client_id")
    .eq("assigned_manager_id", me.id)
    .not("client_id", "is", null);
  const ids = Array.from(
    new Set((projs ?? []).map((p) => p.client_id as string).filter(Boolean))
  );
  if (!ids.length) return [];

  const { data } = await admin
    .from("profiles")
    .select("*")
    .in("id", ids)
    .order("created_at", { ascending: false });
  return (data as Profile[]) ?? [];
}

/**
 * Garde : autorise une action sur un compte CLIENT.
 * - super_admin / admin : tous les clients.
 * - manager : seulement si le client est rattaché à l'un de ses projets.
 * Renvoie une erreur si la cible n'est pas un client ou n'est pas accessible.
 */
async function requireClientAccess(
  userId: string
): Promise<{ me: Profile; admin: ReturnType<typeof createAdminClient> }> {
  const me = await requireStaff();
  const admin = createAdminClient();

  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (!target) throw new Error("Compte introuvable.");
  if (target.role !== "client") throw new Error("Action non autorisée sur ce compte.");

  if (!isAdminRole(me.role)) {
    const { count } = await admin
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("client_id", userId)
      .eq("assigned_manager_id", me.id);
    if (!count) throw new Error("Ce client n'est pas rattaché à vos projets.");
  }

  return { me, admin };
}

/** Crée un compte client et envoie l'email d'activation. Admin uniquement. */
export async function createClientAccount(input: {
  email: string;
  fullName: string;
}): Promise<CreateStaffResult> {
  await requireAdmin();
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide.");
  if (!fullName) throw new Error("Nom requis.");

  const admin = createAdminClient();
  const redirectTo = `${siteUrl()}/espace/callback?next=/espace/activer`;

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { redirectTo, data: { full_name: fullName } },
  });

  let props = linkData?.properties;
  let userId = linkData?.user?.id;
  if (linkErr || !props?.hashed_token) {
    const retry = await admin.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } });
    if (retry.error) throw new Error(retry.error.message);
    props = retry.data?.properties;
    userId = retry.data?.user?.id;
  }
  const actionLink = confirmLink(props, "/espace/callback", "/espace/activer");
  if (!userId || !actionLink) throw new Error("Impossible de créer le compte.");

  const { error: upErr } = await admin
    .from("profiles")
    .update({ role: "client", full_name: fullName, email })
    .eq("id", userId);
  if (upErr) throw new Error(upErr.message);

  let emailSent = false;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from,
        to: email,
        subject: "Votre espace client — Groupe Smart Solutions",
        html: `
          <h2>Bienvenue${fullName ? `, ${fullName}` : ""} 👋</h2>
          <p>Un espace client a été créé pour vous. Cliquez pour l'activer et définir votre mot de passe :</p>
          <p><a href="${actionLink}" style="display:inline-block;background:#e91e63;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:600;">Activer mon espace</a></p>
          <p style="color:#777;font-size:13px;">Ou copiez ce lien : ${actionLink}</p>
        `,
      });
      emailSent = true;
    } catch (e) {
      console.error("[createClientAccount] email error:", e);
    }
  }

  revalidatePath("/admin/equipe");
  return {
    ok: true,
    emailSent,
    actionLink: emailSent ? undefined : actionLink,
    message: emailSent
      ? "Invitation envoyée par email."
      : "Compte créé (email non configuré) — transmettez le lien d'activation.",
  };
}

/** Modifie les infos d'un compte client (nom, email). Staff (manager = ses clients). */
export async function updateClient(
  userId: string,
  input: { fullName?: string; email?: string }
): Promise<void> {
  const { admin } = await requireClientAccess(userId);

  const profileUpdate: Record<string, unknown> = {};
  if (typeof input.fullName === "string") {
    const fullName = input.fullName.trim();
    if (!fullName) throw new Error("Le nom ne peut pas être vide.");
    profileUpdate.full_name = fullName;
  }
  let newEmail: string | undefined;
  if (typeof input.email === "string" && input.email.trim()) {
    newEmail = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw new Error("Email invalide.");
    profileUpdate.email = newEmail;
  }
  if (!Object.keys(profileUpdate).length) return;

  if (newEmail) {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      email: newEmail,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
  }
  const { error } = await admin.from("profiles").update(profileUpdate).eq("id", userId);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/equipe");
}

/** Supprime définitivement un compte client. Staff (manager = ses clients). */
export async function deleteClient(userId: string): Promise<void> {
  const { admin } = await requireClientAccess(userId);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/equipe");
}
