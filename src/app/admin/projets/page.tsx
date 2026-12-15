import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Inbox, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { getProfile } from "@/lib/auth";
import { listProjects } from "@/lib/projects/actions";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  STATUS_ORDER,
  type ProjectStatus,
} from "@/lib/projects/types";

export const metadata: Metadata = {
  title: "Projets — Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");

  const { status } = await searchParams;
  const activeStatus = (STATUS_ORDER.includes(status as ProjectStatus) ? status : "all") as
    | ProjectStatus
    | "all";

  const projects = await listProjects(activeStatus);
  const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" });

  const filters: { key: ProjectStatus | "all"; label: string }[] = [
    { key: "all", label: "Tous" },
    ...STATUS_ORDER.map((s) => ({ key: s, label: STATUS_LABELS[s] })),
  ];

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo variant="dark" className="h-9" />
            <span className="hidden rounded-full bg-plum-900 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-white sm:inline">
              Projets
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin" className="hidden text-sm text-plum-700 hover:text-pink sm:inline">
              Tableau de bord
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-sm text-plum-700 transition-colors hover:text-pink"
        >
          <ArrowLeft size={16} /> Retour
        </Link>

        <div className="mt-4 flex items-center gap-2 text-pink-dark">
          <Inbox size={18} />
          <span className="eyebrow">Demandes & projets</span>
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
          {profile.role === "manager" ? "Mes projets" : "Tous les projets"}
        </h1>
        <p className="mt-2 text-plum-700/80">
          {projects.length} projet{projects.length > 1 ? "s" : ""}
          {activeStatus !== "all" ? ` · ${STATUS_LABELS[activeStatus]}` : ""}.
        </p>

        {/* Filtres par statut */}
        <div className="mt-6 flex flex-wrap gap-2">
          {filters.map((f) => {
            const active = activeStatus === f.key;
            return (
              <Link
                key={f.key}
                href={f.key === "all" ? "/admin/projets" : `/admin/projets?status=${f.key}`}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-pink text-white"
                    : "border border-plum/15 bg-white text-plum-700 hover:border-pink/40"
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>

        {/* Liste */}
        <div className="mt-8 space-y-3">
          {projects.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-plum/15 bg-white p-10 text-center text-plum-700/70">
              Aucun projet ici pour le moment.
            </p>
          ) : (
            projects.map((p) => (
              <Link
                key={p.id}
                href={`/admin/projets/${p.id}`}
                className="group flex items-center gap-4 rounded-2xl border border-plum/10 bg-white p-5 shadow-card transition-transform hover:-translate-y-0.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_STYLES[p.status]}`}
                    >
                      {STATUS_LABELS[p.status]}
                    </span>
                    {p.project_type && (
                      <span className="text-xs text-plum-400">{p.project_type}</span>
                    )}
                  </div>
                  <h2 className="mt-1.5 truncate font-heading text-lg font-bold text-plum-900">
                    {p.client_name || p.title || "Projet sans nom"}
                  </h2>
                  <p className="truncate text-sm text-plum-700/70">
                    {p.client_email}
                    {p.company ? ` · ${p.company}` : ""}
                  </p>
                </div>
                <div className="hidden text-right text-xs text-plum-400 sm:block">
                  {dateFmt.format(new Date(p.created_at))}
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
