import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowUpRight, ShieldCheck, Clock, KeyRound, Video, Boxes, MessageSquare, Share2, Inbox, Users, Phone, CalendarClock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { branches } from "@/lib/utils";
import { getProfile, isAdminRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");
  const email = profile.email || "admin";
  const isAdmin = isAdminRole(profile.role);
  // Tout le staff accède à la page comptes : admins = équipe + clients, managers = leurs clients.
  const canSeeTeam = true;

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo variant="dark" className="h-9" />
            <span className="hidden rounded-full bg-plum-900 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-white sm:inline">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="hidden text-sm text-plum-700 hover:text-pink sm:inline">
              Voir le site
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 lg:px-8">
        <div className="flex items-center gap-2 text-pink-dark">
          <ShieldCheck size={18} />
          <span className="eyebrow">Poste de pilotage</span>
        </div>
        <h1 className="mt-3 font-heading text-3xl font-bold text-plum-900 sm:text-4xl">
          Bonjour 👋
        </h1>
        <p className="mt-2 text-plum-700/80">
          Connecté en tant que <strong className="text-plum-900">{email}</strong>.
          Choisissez un outil pour accéder à son administration.
        </p>

        {/* Pilotage des projets / demandes */}
        <div className="mt-10">
          <div className="flex items-center gap-2 text-pink-dark">
            <Inbox size={18} />
            <span className="eyebrow">Projets & clients</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Link
              href="/admin/projets"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <Inbox size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  {profile.role === "manager" ? "Mes projets" : "Projets & demandes"}
                </span>
                <span className="block text-sm text-plum-700/70">
                  Demandes du quiz, suivi &amp; assignation
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>

            {canSeeTeam && (
              <Link
                href="/admin/equipe"
                className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                  <Users size={20} />
                </span>
                <span>
                  <span className="block font-heading text-base font-bold text-plum-900">
                    {isAdmin ? "Comptes & accès" : "Mes clients"}
                  </span>
                  <span className="block text-sm text-plum-700/70">
                    {isAdmin
                      ? "Équipe, clients & mots de passe"
                      : "Vos clients & mots de passe"}
                  </span>
                </span>
                <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
              </Link>
            )}

            <Link
              href="/admin/rendez-vous"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <Phone size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  {profile.role === "manager" ? "Mes rendez-vous" : "Rendez-vous"}
                </span>
                <span className="block text-sm text-plum-700/70">
                  Demandes d&apos;appel &amp; attribution
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>

            <Link
              href="/admin/disponibilites"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <CalendarClock size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  Mes disponibilités
                </span>
                <span className="block text-sm text-plum-700/70">
                  Vos créneaux pour les appels
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {branches.map((b) => {
            const available = Boolean(b.adminUrl);
            return (
              <article
                key={b.slug}
                className="relative overflow-hidden rounded-3xl border border-plum/10 bg-white p-8 shadow-card"
              >
                <span
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: b.color }}
                />
                <div className="flex items-start justify-between">
                  <div>
                    <p className="eyebrow" style={{ color: b.color }}>
                      {b.domain}
                    </p>
                    <h2 className="mt-1 font-heading text-2xl font-extrabold text-plum-900">
                      {b.name}
                    </h2>
                  </div>
                  <span
                    className="rounded-full px-3 py-1 text-xs font-semibold"
                    style={{ color: b.color, backgroundColor: `${b.color}1f` }}
                  >
                    {b.status}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-plum-700/80">
                  {b.description}
                </p>

                {available ? (
                  <a
                    href={b.adminUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
                    style={{ backgroundColor: b.color }}
                  >
                    Ouvrir l&apos;administration <ArrowUpRight size={16} />
                  </a>
                ) : (
                  <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-plum/15 px-6 py-3 text-sm font-medium text-plum-400">
                    <Clock size={15} /> Administration bientôt disponible
                  </span>
                )}
              </article>
            );
          })}

          <article className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-plum/20 bg-white/50 p-8 text-center">
            <p className="font-heading text-lg font-bold text-plum-400">Nouvel outil</p>
            <p className="mt-1 text-sm text-plum-400">
              Vos prochaines solutions apparaîtront ici.
            </p>
          </article>
        </div>

        <div className="mt-12">
          <div className="flex items-center gap-2 text-pink-dark">
            <Video size={18} />
            <span className="eyebrow">Contenu du site</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Link
              href="/admin/video"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <Video size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  Vidéo d&apos;accueil
                </span>
                <span className="block text-sm text-plum-700/70">
                  Ajouter ou changer la vidéo
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>

            <Link
              href="/admin/ecosysteme"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <Boxes size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  Écosystème
                </span>
                <span className="block text-sm text-plum-700/70">
                  Gérer les projets &amp; partenaires
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>

            <Link
              href="/admin/avis"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <MessageSquare size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  Avis
                </span>
                <span className="block text-sm text-plum-700/70">
                  Lire &amp; modérer les commentaires
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>

            <Link
              href="/admin/reseaux"
              className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-pink/10 text-pink-dark">
                <Share2 size={20} />
              </span>
              <span>
                <span className="block font-heading text-base font-bold text-plum-900">
                  Réseaux sociaux
                </span>
                <span className="block text-sm text-plum-700/70">
                  Studio IA, calendrier &amp; publications
                </span>
              </span>
              <ArrowUpRight size={16} className="ml-auto text-plum-400 transition-colors group-hover:text-pink" />
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-plum/10 bg-white p-5 sm:flex-row sm:items-center">
          <p className="text-sm text-plum-700/70">
            Gère l&apos;accès à ton espace d&apos;administration.
          </p>
          <Link
            href="/admin/reset"
            className="inline-flex items-center gap-2 rounded-full border border-plum/15 px-5 py-2.5 text-sm font-medium text-plum-700 transition-colors hover:border-pink hover:text-pink"
          >
            <KeyRound size={15} /> Changer mon mot de passe
          </Link>
        </div>
      </div>
    </main>
  );
}
