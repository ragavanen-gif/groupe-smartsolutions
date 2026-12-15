import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { FolderOpen, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABELS, STATUS_STYLES, type Project } from "@/lib/projects/types";

export const metadata: Metadata = {
  title: "Mon espace — Groupe Smart Solutions",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function EspacePage() {
  const profile = await getProfile();
  if (!profile) redirect("/espace/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });
  const projects = (data as Project[]) ?? [];

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo variant="dark" className="h-9" />
            <span className="hidden rounded-full bg-plum-900 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-white sm:inline">
              Espace client
            </span>
          </div>
          <LogoutButton redirectTo="/espace/login" />
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-12 lg:px-8">
        <div className="flex items-center gap-2 text-pink-dark">
          <FolderOpen size={18} />
          <span className="eyebrow">Mon espace</span>
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
          Bonjour{profile.full_name ? ` ${profile.full_name}` : ""} 👋
        </h1>
        <p className="mt-2 text-plum-700/80">Suivez l'avancement de vos projets.</p>

        <div className="mt-8 space-y-3">
          {projects.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-plum/15 bg-white p-10 text-center text-plum-700/70">
              Aucun projet pour le moment.
            </p>
          ) : (
            projects.map((p) => (
              <Link
                key={p.id}
                href={`/espace/projet/${p.id}`}
                className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 shadow-card transition-transform hover:-translate-y-0.5"
              >
                <div className="min-w-0 flex-1">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_STYLES[p.status]}`}
                  >
                    {STATUS_LABELS[p.status]}
                  </span>
                  <h2 className="mt-1.5 truncate font-heading text-lg font-bold text-plum-900">
                    {p.title || p.project_type || "Mon projet"}
                  </h2>
                  {p.project_type && (
                    <p className="truncate text-sm text-plum-700/70">{p.project_type}</p>
                  )}
                </div>
                <ArrowUpRight
                  size={18}
                  className="shrink-0 text-plum-300 transition-colors group-hover:text-pink"
                />
              </Link>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
