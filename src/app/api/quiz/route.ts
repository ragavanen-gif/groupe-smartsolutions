import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { site } from "@/lib/utils";

export const runtime = "nodejs";

type AnswerEntry = { question: string; answer: string };

type QuizPayload = {
  projectType?: string;
  domain?: string;
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  message?: string;
  answers?: AnswerEntry[];
  /** honeypot : doit rester vide */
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
  let body: QuizPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { projectType, domain, name, email, phone, company, message, answers, website } = body;

  // Honeypot : un bot remplit ce champ caché.
  if (website) return NextResponse.json({ ok: true });

  if (!name || !email) {
    return NextResponse.json(
      { error: "Merci d'indiquer votre nom et votre email." },
      { status: 400 }
    );
  }
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!emailOk) return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });

  if (!isAdminClientConfigured()) {
    return NextResponse.json(
      { error: "Service indisponible pour le moment. Merci de réessayer plus tard." },
      { status: 503 }
    );
  }

  const cleanAnswers = Array.isArray(answers)
    ? answers.filter((a) => a && a.question && a.answer).slice(0, 50)
    : [];

  // Titre lisible du projet.
  const title = `${projectType || "Nouveau projet"} — ${name}`.slice(0, 180);

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("projects")
    .insert({
      status: "new",
      title,
      project_type: projectType || null,
      domain: domain || null,
      client_name: name,
      client_email: email,
      client_phone: phone || null,
      company: company || null,
      summary: message || null,
      quiz_answers: cleanAnswers,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[api/quiz] insert error:", error.message);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre demande. Réessayez." },
      { status: 500 }
    );
  }

  // Notification email (optionnelle) à l'équipe.
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const to = process.env.CONTACT_TO_EMAIL || site.email;
      const from = process.env.CONTACT_FROM_EMAIL || `Smart Solutions <${site.email}>`;
      const resend = new Resend(apiKey);
      const rows = cleanAnswers
        .map(
          (a) =>
            `<tr><td style="padding:4px 10px;color:#5f2b60;"><strong>${escapeHtml(
              a.question
            )}</strong></td><td style="padding:4px 10px;">${escapeHtml(a.answer)}</td></tr>`
        )
        .join("");
      await resend.emails.send({
        from,
        to,
        subject: `Nouvelle demande — ${escapeHtml(projectType || "projet")} (${escapeHtml(name)})`,
        html: `
          <h2>Nouvelle demande via le quiz</h2>
          <p><strong>Nom :</strong> ${escapeHtml(name)}</p>
          <p><strong>Email :</strong> ${escapeHtml(email)}</p>
          ${phone ? `<p><strong>Téléphone :</strong> ${escapeHtml(phone)}</p>` : ""}
          ${company ? `<p><strong>Société :</strong> ${escapeHtml(company)}</p>` : ""}
          <p><strong>Type de projet :</strong> ${escapeHtml(projectType || "—")}</p>
          ${message ? `<hr /><p>${escapeHtml(message).replace(/\n/g, "<br />")}</p>` : ""}
          ${rows ? `<hr /><table style="border-collapse:collapse;">${rows}</table>` : ""}
        `,
      });
    } catch (e) {
      // L'email ne doit pas bloquer l'enregistrement de la demande.
      console.error("[api/quiz] email error:", e);
    }
  }

  return NextResponse.json({ ok: true, id: data.id });
}
