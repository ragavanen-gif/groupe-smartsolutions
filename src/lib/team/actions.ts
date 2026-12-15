"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, requireSuperAdmin, type Profile, type Role } from "@/lib/auth";
import { site } from "@/lib/utils";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_ORIGIN ||
    "https://groupesmartsolutions.fr"
  );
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

  let actionLink = linkData?.properties?.action_link;
  let userId = linkData?.user?.id;
  if (linkErr || !actionLink) {
    // Compte déjà existant → lien de récupération.
    const retry = await admin.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } });
    if (retry.error) throw new Error(retry.error.message);
    actionLink = retry.data?.properties?.action_link;
    userId = retry.data?.user?.id;
  }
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
        html: `
          <h2>Bienvenue dans l'équipe 👋</h2>
          <p>Un accès ${role === "admin" ? "administrateur" : "gestionnaire"} a été créé pour vous.</p>
          <p>Cliquez pour activer votre compte et définir votre mot de passe :</p>
          <p><a href="${actionLink}" style="display:inline-block;background:#e91e63;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:600;">Activer mon compte</a></p>
          <p style="color:#777;font-size:13px;">Ou copiez ce lien : ${actionLink}</p>
        `,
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
