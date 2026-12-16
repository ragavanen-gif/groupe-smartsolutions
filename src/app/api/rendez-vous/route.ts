import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { site } from "@/lib/utils";
import { renderEmail, emailInfoBox } from "@/lib/email";
import {
  SLOT_MINUTES,
  BOOKING_HORIZON_DAYS,
  MIN_LEAD_MINUTES,
} from "@/lib/booking/config";
import {
  computeSlotDays,
  staffFreeAt,
  formatFull,
  type AvailRule,
  type AvailException,
  type BookedAppt,
} from "@/lib/booking/slots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadAvailability() {
  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const [{ data: rules }, { data: exceptions }, { data: appts }] = await Promise.all([
    admin.from("availability_rules").select("staff_id, weekday, start_min, end_min"),
    admin
      .from("availability_exceptions")
      .select("staff_id, day, start_min, end_min, kind")
      .gte("day", today),
    admin
      .from("appointments")
      .select("starts_at")
      .gte("starts_at", nowIso)
      .in("status", ["pending", "confirmed"]),
  ]);
  return {
    rules: (rules as AvailRule[]) ?? [],
    exceptions: (exceptions as AvailException[]) ?? [],
    appointments: (appts as BookedAppt[]) ?? [],
  };
}

/** GET : créneaux disponibles, regroupés par jour. */
export async function GET() {
  if (!isAdminClientConfigured()) {
    return NextResponse.json({ days: [] });
  }
  const { rules, exceptions, appointments } = await loadAvailability();
  const days = computeSlotDays({
    now: new Date(),
    rules,
    exceptions,
    appointments,
    horizonDays: BOOKING_HORIZON_DAYS,
    slotMinutes: SLOT_MINUTES,
    minLeadMinutes: MIN_LEAD_MINUTES,
  });
  return NextResponse.json({ days });
}

type BookPayload = {
  startISO?: string;
  name?: string;
  email?: string;
  phone?: string;
  topic?: string;
  website?: string; // honeypot
};

/** POST : réserve un créneau. */
export async function POST(request: Request) {
  let body: BookPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { startISO, name, email, phone, topic, website } = body;
  if (website) return NextResponse.json({ ok: true }); // honeypot

  if (!startISO || !name || !email || !phone) {
    return NextResponse.json(
      { error: "Merci d'indiquer un créneau, votre nom, votre email et votre téléphone." },
      { status: 400 }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  }
  const start = new Date(startISO);
  if (Number.isNaN(start.getTime())) {
    return NextResponse.json({ error: "Créneau invalide." }, { status: 400 });
  }
  if (start.getTime() < Date.now() + MIN_LEAD_MINUTES * 60000) {
    return NextResponse.json({ error: "Ce créneau n'est plus réservable." }, { status: 409 });
  }
  if (!isAdminClientConfigured()) {
    return NextResponse.json({ error: "Service indisponible. Réessayez plus tard." }, { status: 503 });
  }

  // Revalidation serveur : le créneau est-il encore disponible ?
  const { rules, exceptions } = await loadAvailability();
  const free = staffFreeAt({ startISO: start.toISOString(), slotMinutes: SLOT_MINUTES, rules, exceptions });
  if (free.size === 0) {
    return NextResponse.json({ error: "Ce créneau n'est plus disponible." }, { status: 409 });
  }

  const admin = createAdminClient();
  const { count } = await admin
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("starts_at", start.toISOString())
    .in("status", ["pending", "confirmed"]);
  if ((count ?? 0) >= free.size) {
    return NextResponse.json({ error: "Ce créneau vient d'être réservé." }, { status: 409 });
  }

  const { data, error } = await admin
    .from("appointments")
    .insert({
      starts_at: start.toISOString(),
      duration_min: SLOT_MINUTES,
      name: String(name).slice(0, 180),
      email: String(email).slice(0, 180),
      phone: String(phone).slice(0, 40),
      topic: topic ? String(topic).slice(0, 500) : null,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) {
    console.error("[api/rendez-vous] insert error:", error.message);
    return NextResponse.json({ error: "Impossible d'enregistrer la demande." }, { status: 500 });
  }

  // Emails best-effort.
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const when = formatFull(start);
    try {
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const to = process.env.CONTACT_TO_EMAIL || site.email;
      const resend = new Resend(apiKey);
      // Notification équipe
      await resend.emails.send({
        from,
        to,
        subject: `Nouvelle demande de RDV — ${escapeHtml(name!)} (${when})`,
        html: renderEmail({
          title: "Nouvelle demande de rendez-vous téléphonique",
          preheader: `${escapeHtml(name!)} — ${when}`,
          body: `
            ${emailInfoBox(
              `<strong style="color:#2b0f2e;">📞 ${escapeHtml(when)}</strong><br />
               <span style="color:#9a7f9a;">Nom :</span> <strong>${escapeHtml(name!)}</strong><br />
               <span style="color:#9a7f9a;">Email :</span> ${escapeHtml(email!)}<br />
               <span style="color:#9a7f9a;">Téléphone :</span> ${escapeHtml(phone!)}`
            )}
            ${topic ? `<p style="margin:0 0 4px;color:#9a7f9a;">Message :</p><p style="margin:0;">${escapeHtml(topic).replace(/\n/g, "<br />")}</p>` : ""}
          `,
          footnote: "À attribuer depuis l'espace admin → Rendez-vous.",
        }),
      });
      // Accusé de réception au visiteur
      await resend.emails.send({
        from,
        to: email!,
        subject: "Votre demande de rendez-vous est bien reçue",
        html: renderEmail({
          title: "Merci, votre demande est enregistrée 📨",
          preheader: `Demande de rendez-vous reçue pour le ${when}`,
          body: `
            <p style="margin:0 0 4px;">Bonjour ${escapeHtml(name!)},</p>
            <p style="margin:0 0 4px;">Nous avons bien reçu votre demande de rendez-vous téléphonique pour le&nbsp;:</p>
            ${emailInfoBox(`<strong style="color:#2b0f2e;font-size:16px;">📞 ${escapeHtml(when)}</strong>`)}
            <p style="margin:0;">Nous vous confirmons ce créneau très rapidement par email.</p>
          `,
        }),
      });
    } catch (e) {
      console.error("[api/rendez-vous] email error:", e);
    }
  }

  return NextResponse.json({ ok: true, id: data.id });
}
