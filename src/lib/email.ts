/**
 * Gabarit d'email partagé — charte Groupe Smart Solutions.
 * Rendu HTML compatible messagerie (tables + styles inline), logo, bouton,
 * pied de page. Utilisé par tous les emails transactionnels du site.
 */

import { site } from "@/lib/utils";

const PLUM_900 = "#2b0f2e";
const PLUM_700 = "#4a1a4a";
const PLUM_400 = "#9a7f9a";
const PINK = "#e91e63";
const IVORY = "#faf7fb";
const BORDER = "#ece1ee";

export function emailSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_ORIGIN ||
    "https://groupesmartsolutions.fr"
  );
}

/** Bouton d'action principal (pilule rose). */
export function emailButton(label: string, url: string): string {
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
    <tr>
      <td align="center" bgcolor="${PINK}" style="border-radius:999px;">
        <a href="${url}" target="_blank"
           style="display:inline-block;padding:14px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">
          ${label}
        </a>
      </td>
    </tr>
  </table>`;
}

/** Encadré d'information (détails RDV, récap…). */
export function emailInfoBox(innerHtml: string): string {
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="margin:8px 0 20px;background:${IVORY};border:1px solid ${BORDER};border-radius:14px;">
    <tr><td style="padding:16px 20px;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:${PLUM_700};line-height:1.6;">
      ${innerHtml}
    </td></tr>
  </table>`;
}

/** Tableau clé / valeur (ex. réponses de quiz). */
export function emailKeyValues(rows: Array<[string, string]>): string {
  if (!rows.length) return "";
  const body = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:${PLUM_400};vertical-align:top;white-space:nowrap;padding-right:16px;">${k}</td>
        <td style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:${PLUM_900};font-weight:600;">${v}</td>
      </tr>`
    )
    .join("");
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="margin:8px 0 20px;background:${IVORY};border:1px solid ${BORDER};border-radius:14px;">
    <tr><td style="padding:12px 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table>
    </td></tr>
  </table>`;
}

export interface EmailOptions {
  /** Titre affiché en gros dans le corps. */
  title: string;
  /** Texte d'aperçu (masqué, affiché par la messagerie à côté de l'objet). */
  preheader?: string;
  /** Corps HTML (paragraphes, encadrés, bouton via les helpers ci-dessus). */
  body: string;
  /** Petite note grise sous le corps (optionnelle). */
  footnote?: string;
}

/** Enveloppe HTML complète d'un email, avec logo + pied de page. */
export function renderEmail({ title, preheader, body, footnote }: EmailOptions): string {
  const siteUrl = emailSiteUrl();
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" />
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:${IVORY};">
  ${
    preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;height:0;width:0;">${preheader}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               style="max-width:560px;background:#ffffff;border:1px solid ${BORDER};border-radius:20px;overflow:hidden;box-shadow:0 10px 30px rgba(74,26,74,0.08);">
          <!-- barre dégradée -->
          <tr><td style="height:5px;line-height:5px;font-size:0;background:linear-gradient(90deg,#34c24a 0%,${PINK} 40%,#f4c81f 70%,#29abe2 100%);">&nbsp;</td></tr>
          <!-- logo -->
          <tr>
            <td align="center" style="padding:28px 32px 8px;">
              <a href="${siteUrl}" target="_blank" style="text-decoration:none;">
                <img src="${siteUrl}/logo-smart.png" alt="Groupe Smart Solutions" width="190"
                     style="display:block;border:0;width:190px;max-width:70%;height:auto;" />
              </a>
            </td>
          </tr>
          <!-- contenu -->
          <tr>
            <td style="padding:12px 36px 8px;">
              <h1 style="margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:22px;line-height:1.3;font-weight:800;color:${PLUM_900};">${title}</h1>
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:${PLUM_700};">
                ${body}
              </div>
              ${
                footnote
                  ? `<p style="margin:20px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:${PLUM_400};">${footnote}</p>`
                  : ""
              }
            </td>
          </tr>
          <!-- pied de page -->
          <tr>
            <td style="padding:28px 36px 30px;">
              <div style="border-top:1px solid ${BORDER};padding-top:20px;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.7;color:${PLUM_400};">
                <strong style="color:${PLUM_700};">Groupe Smart Solutions</strong><br />
                Conseil &amp; solutions digitales —
                <a href="${siteUrl}" target="_blank" style="color:${PINK};text-decoration:none;">groupesmartsolutions.fr</a>
                &nbsp;·&nbsp;
                <a href="tel:${site.phone.replace(/\s|\(|\)/g, "")}" style="color:${PLUM_400};text-decoration:none;">${site.phone}</a>
                &nbsp;·&nbsp;
                <a href="mailto:${site.email}" style="color:${PLUM_400};text-decoration:none;">${site.email}</a>
                &nbsp;·&nbsp;
                <a href="${site.instagram}" target="_blank" style="color:${PINK};text-decoration:none;">Instagram</a>
                <br /><br />
                <span style="color:${PLUM_400};font-size:11px;line-height:1.7;">
                  ${site.legal.company} — ${site.legal.form} au capital de ${site.legal.capital}.<br />
                  Siège social : ${site.legal.siege}.<br />
                  RCS ${site.legal.rcs} · SIRET ${site.legal.siret} · TVA ${site.legal.tva}.<br />
                  Directeur de la publication : ${site.legal.director}.
                </span>
                <br /><br />
                <a href="${siteUrl}/mentions-legales" target="_blank" style="color:${PINK};text-decoration:none;">Mentions légales</a>
                &nbsp;·&nbsp;
                <a href="${siteUrl}/confidentialite" target="_blank" style="color:${PINK};text-decoration:none;">Confidentialité</a><br />
                <span style="color:${PLUM_400};">© ${year} ${site.legal.company}. Tous droits réservés. Email automatique.</span>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
