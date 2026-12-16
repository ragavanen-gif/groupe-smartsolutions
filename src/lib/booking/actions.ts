"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff, requireAdmin, isAdminRole, type Profile } from "@/lib/auth";
import { site } from "@/lib/utils";
import { hhmmToMinutes } from "./config";
import { formatFull } from "./slots";
import { renderEmail, emailInfoBox } from "@/lib/email";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type AvailabilityRule = {
  id: string;
  staff_id: string;
  weekday: number;
  start_min: number;
  end_min: number;
};

export type AvailabilityException = {
  id: string;
  staff_id: string;
  day: string;
  start_min: number;
  end_min: number;
  kind: "open" | "block";
};

export type Appointment = {
  id: string;
  created_at: string;
  starts_at: string;
  duration_min: number;
  name: string;
  email: string;
  phone: string | null;
  topic: string | null;
  status: "pending" | "confirmed" | "done" | "cancelled";
  assigned_staff_id: string | null;
  notes: string | null;
};

/* ───────────────── Disponibilités (conseiller connecté) ───────────────── */

export async function listMyAvailability(): Promise<{
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
}> {
  const me = await requireStaff();
  const admin = createAdminClient();
  const [{ data: rules }, { data: exceptions }] = await Promise.all([
    admin
      .from("availability_rules")
      .select("*")
      .eq("staff_id", me.id)
      .order("weekday", { ascending: true })
      .order("start_min", { ascending: true }),
    admin
      .from("availability_exceptions")
      .select("*")
      .eq("staff_id", me.id)
      .gte("day", new Date().toISOString().slice(0, 10))
      .order("day", { ascending: true }),
  ]);
  return {
    rules: (rules as AvailabilityRule[]) ?? [],
    exceptions: (exceptions as AvailabilityException[]) ?? [],
  };
}

export async function addRule(input: {
  weekday: number;
  start: string;
  end: string;
}): Promise<void> {
  const me = await requireStaff();
  const start = hhmmToMinutes(input.start);
  const end = hhmmToMinutes(input.end);
  if (start === null || end === null) throw new Error("Horaire invalide.");
  if (end <= start) throw new Error("L'heure de fin doit être après l'heure de début.");
  if (input.weekday < 0 || input.weekday > 6) throw new Error("Jour invalide.");

  const admin = createAdminClient();
  const { error } = await admin.from("availability_rules").insert({
    staff_id: me.id,
    weekday: input.weekday,
    start_min: start,
    end_min: end,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/disponibilites");
}

/**
 * Définit la disponibilité générale en une fois : une même plage horaire
 * appliquée aux jours cochés. Remplace toutes les règles récurrentes existantes.
 */
export async function setWeeklyAvailability(input: {
  days: number[];
  start: string;
  end: string;
}): Promise<void> {
  const me = await requireStaff();
  const start = hhmmToMinutes(input.start);
  const end = hhmmToMinutes(input.end);
  if (start === null || end === null) throw new Error("Horaire invalide.");
  if (end <= start) throw new Error("L'heure de fin doit être après l'heure de début.");

  const days = Array.from(new Set(input.days)).filter((d) => d >= 0 && d <= 6);

  const admin = createAdminClient();
  // Remplace l'ensemble des règles récurrentes du conseiller.
  const { error: delErr } = await admin
    .from("availability_rules")
    .delete()
    .eq("staff_id", me.id);
  if (delErr) throw new Error(delErr.message);

  if (days.length) {
    const rows = days.map((weekday) => ({
      staff_id: me.id,
      weekday,
      start_min: start,
      end_min: end,
    }));
    const { error: insErr } = await admin.from("availability_rules").insert(rows);
    if (insErr) throw new Error(insErr.message);
  }
  revalidatePath("/admin/disponibilites");
}

export async function deleteRule(id: string): Promise<void> {
  const me = await requireStaff();
  const admin = createAdminClient();
  const { error } = await admin
    .from("availability_rules")
    .delete()
    .eq("id", id)
    .eq("staff_id", me.id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/disponibilites");
}

export async function addException(input: {
  day: string;
  start: string;
  end: string;
  kind: "open" | "block";
}): Promise<void> {
  const me = await requireStaff();
  const start = hhmmToMinutes(input.start);
  const end = hhmmToMinutes(input.end);
  if (start === null || end === null) throw new Error("Horaire invalide.");
  if (end <= start) throw new Error("L'heure de fin doit être après l'heure de début.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day)) throw new Error("Date invalide.");

  const admin = createAdminClient();
  const { error } = await admin.from("availability_exceptions").insert({
    staff_id: me.id,
    day: input.day,
    start_min: start,
    end_min: end,
    kind: input.kind === "open" ? "open" : "block",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/disponibilites");
}

export async function deleteException(id: string): Promise<void> {
  const me = await requireStaff();
  const admin = createAdminClient();
  const { error } = await admin
    .from("availability_exceptions")
    .delete()
    .eq("id", id)
    .eq("staff_id", me.id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/disponibilites");
}

/* ───────────────── Rendez-vous ───────────────── */

/** Liste des RDV : admin = tous ; chargé de projet = ceux qui lui sont attribués. */
export async function listAppointments(): Promise<Appointment[]> {
  const me = await requireStaff();
  const admin = createAdminClient();
  let q = admin.from("appointments").select("*").order("starts_at", { ascending: true });
  if (!isAdminRole(me.role)) q = q.eq("assigned_staff_id", me.id);
  const { data } = await q;
  return (data as Appointment[]) ?? [];
}

/** Attribue un RDV à un conseiller (ou se l'attribue) + confirme + email. Admin uniquement. */
export async function assignAppointment(appointmentId: string, staffId: string): Promise<void> {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: appt, error: aErr } = await admin
    .from("appointments")
    .update({ assigned_staff_id: staffId, status: "confirmed", updated_at: new Date().toISOString() })
    .eq("id", appointmentId)
    .select("*")
    .single();
  if (aErr) throw new Error(aErr.message);

  // Nom du conseiller (pour l'email).
  const { data: staff } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", staffId)
    .maybeSingle();

  await sendConfirmationEmail(appt as Appointment, staff?.full_name ?? null);
  revalidatePath("/admin/rendez-vous");
}

/** Change le statut d'un RDV. Admin = tous ; manager = les siens. */
export async function updateAppointmentStatus(
  appointmentId: string,
  status: Appointment["status"]
): Promise<void> {
  const me = await requireStaff();
  const admin = createAdminClient();

  if (!isAdminRole(me.role)) {
    const { data } = await admin
      .from("appointments")
      .select("assigned_staff_id")
      .eq("id", appointmentId)
      .maybeSingle();
    if (!data || data.assigned_staff_id !== me.id) throw new Error("Accès refusé.");
  }

  const { error } = await admin
    .from("appointments")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", appointmentId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/rendez-vous");
}

async function sendConfirmationEmail(appt: Appointment, staffName: string | null) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
    const resend = new Resend(apiKey);
    const when = formatFull(new Date(appt.starts_at));
    await resend.emails.send({
      from,
      to: appt.email,
      subject: "Votre rendez-vous téléphonique est confirmé",
      html: renderEmail({
        title: "Rendez-vous confirmé ✅",
        preheader: `Votre rendez-vous téléphonique : ${when}`,
        body: `
          <p style="margin:0 0 4px;">Bonjour ${esc(appt.name)},</p>
          <p style="margin:0 0 4px;">Votre rendez-vous téléphonique est confirmé :</p>
          ${emailInfoBox(
            `<strong style="color:#2b0f2e;font-size:16px;">📞 ${esc(when)}</strong>` +
              (staffName ? `<br /><span style="color:#9a7f9a;">Votre interlocuteur :</span> <strong>${esc(staffName)}</strong>` : "")
          )}
          <p style="margin:0;">Nous vous appellerons au numéro indiqué${appt.phone ? ` (${esc(appt.phone)})` : ""}.</p>
        `,
        footnote: "Si vous souhaitez modifier ce créneau, répondez simplement à cet email.",
      }),
    });
  } catch (e) {
    console.error("[booking] confirmation email error:", e);
  }
}

/** Utilitaire : liste des conseillers (staff) pour l'attribution. */
export async function listStaffProfiles(): Promise<Profile[]> {
  await requireAdmin();
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("*")
    .in("role", ["super_admin", "admin", "manager"])
    .order("full_name", { ascending: true });
  return (data as Profile[]) ?? [];
}
