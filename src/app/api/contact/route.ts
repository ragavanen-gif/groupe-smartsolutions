import { NextResponse } from "next/server";
import { Resend } from "resend";
import { site } from "@/lib/utils";
import { renderEmail, emailInfoBox, emailKeyValues } from "@/lib/email";

export const runtime = "nodejs";

type ContactPayload = {
  name?: string;
  email?: string;
  company?: string;
  subject?: string;
  projectType?: string;
  budget?: string;
  availability?: string;
  message?: string;
  /** champ piège anti-spam : doit rester vide */
  website?: string;
};

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(request: Request) {
  let body: ContactPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { name, email, company, subject, projectType, budget, availability, message, website } = body;
  const type = projectType || subject || "—";

  // Honeypot : un bot remplit ce champ caché.
  if (website) {
    return NextResponse.json({ ok: true });
  }

  if (!name || !email || !message) {
    return NextResponse.json(
      { error: "Merci de renseigner votre nom, votre email et votre message." },
      { status: 400 }
    );
  }

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!emailOk) {
    return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL || site.email;
  const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;

  // Pas encore configuré : le front basculera sur un repli mailto.
  if (!apiKey) {
    return NextResponse.json(
      { configured: false, error: "Service d'envoi non configuré." },
      { status: 503 }
    );
  }

  const resend = new Resend(apiKey);

  const infoRows: Array<[string, string]> = [
    ["Nom", escapeHtml(name)],
    ["Email", escapeHtml(email)],
  ];
  if (company) infoRows.push(["Société", escapeHtml(company)]);
  infoRows.push(["Type de projet", escapeHtml(type)]);
  if (budget) infoRows.push(["Budget indicatif", escapeHtml(budget)]);
  if (availability) infoRows.push(["Disponibilité", escapeHtml(availability)]);

  const html = renderEmail({
    title: "Nouvelle demande — formulaire de contact ✉️",
    preheader: `${escapeHtml(name)} — ${escapeHtml(type)}`,
    body: `
      ${emailKeyValues(infoRows)}
      <p style="margin:0 0 4px;color:#9a7f9a;">Message :</p>
      ${emailInfoBox(escapeHtml(message).replace(/\n/g, "<br />"))}
    `,
    footnote: "Répondez directement à cet email pour recontacter la personne.",
  });

  try {
    const { error } = await resend.emails.send({
      from,
      to: [to],
      replyTo: email,
      subject: `[Projet] ${type} — ${name}`,
      html,
    });

    if (error) {
      console.error("Resend error:", error);
      return NextResponse.json(
        { error: "L'envoi a échoué. Merci de réessayer." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Contact route error:", err);
    return NextResponse.json(
      { error: "Une erreur est survenue. Merci de réessayer." },
      { status: 500 }
    );
  }
}
