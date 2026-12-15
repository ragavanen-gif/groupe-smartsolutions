import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Mail, Phone, Building2, MessageSquare, FileText, Clock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { ProjectControls } from "@/components/admin/projects/ProjectControls";
import { Messages } from "@/components/projet/Messages";
import { Documents } from "@/components/projet/Documents";
import { getProfile, isAdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getProject,
  listDocuments,
  listMessages,
  listManagers,
  listEvents,
} from "@/lib/projects/actions";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/projects/types";

export const metadata: Metadata = {
  title: "Projet — Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");

  const project = await getProject(id);
  if (!project) notFound();

  const isAdmin = isAdminRole(profile.role);
  const [documents, messages, events, managers] = await Promise.all([
    listDocuments(id),
    listMessages(id),
    listEvents(id),
    isAdmin ? listManagers() : Promise.resolve([]),
  ]);

  // Noms des participants (pour la messagerie).
  const supabase = await createClient();
  const participantIds = [profile.id, project.assigned_manager_id, project.client_id].filter(
    Boolean
  ) as string[];
  const { data: participantRows } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", participantIds);
  const participants = (participantRows ?? []).map((p) => ({
    id: p.id,
    name: p.full_name || p.email || "Participant",
  }));
  if (!participants.some((p) => p.id === profile.id)) {
    participants.push({ id: profile.id, name: profile.full_name || "Moi" });
  }

  const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <Logo variant="dark" className="h-9" />
          <div className="flex items-center gap-3">
            <Link href="/admin/projets" className="hidden text-sm text-plum-700 hover:text-pink sm:inline">
              Tous les projets
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
        <Link
          href="/admin/projets"
          className="inline-flex items-center gap-2 text-sm text-plum-700 transition-colors hover:text-pink"
        >
          <ArrowLeft size={16} /> Tous les projets
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_STYLES[project.status]}`}
          >
            {STATUS_LABELS[project.status]}
          </span>
          {project.project_type && (
            <span className="text-xs text-plum-400">{project.project_type}</span>
          )}
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
          {project.client_name || project.title || "Projet"}
        </h1>
        <p className="mt-1 text-sm text-plum-400">
          Reçu le {dateFmt.format(new Date(project.created_at))}
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
          {/* Colonne principale */}
          <div className="space-y-6">
            {/* Coordonnées */}
            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <h2 className="font-heading text-lg font-bold text-plum-900">Contact</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {project.client_email && (
                  <a
                    href={`mailto:${project.client_email}`}
                    className="flex items-center gap-2 text-sm text-plum-700 hover:text-pink"
                  >
                    <Mail size={16} className="text-pink-dark" /> {project.client_email}
                  </a>
                )}
                {project.client_phone && (
                  <a
                    href={`tel:${project.client_phone}`}
                    className="flex items-center gap-2 text-sm text-plum-700 hover:text-pink"
                  >
                    <Phone size={16} className="text-pink-dark" /> {project.client_phone}
                  </a>
                )}
                {project.company && (
                  <span className="flex items-center gap-2 text-sm text-plum-700">
                    <Building2 size={16} className="text-pink-dark" /> {project.company}
                  </span>
                )}
              </div>
              {project.summary && (
                <p className="mt-4 whitespace-pre-line rounded-xl bg-ivory p-4 text-sm text-plum-700/85">
                  {project.summary}
                </p>
              )}
            </section>

            {/* Réponses au quiz */}
            {project.quiz_answers && project.quiz_answers.length > 0 && (
              <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
                <h2 className="font-heading text-lg font-bold text-plum-900">
                  Réponses au questionnaire
                </h2>
                <dl className="mt-4 space-y-3">
                  {project.quiz_answers.map((a, i) => (
                    <div key={i} className="border-b border-plum/5 pb-3 last:border-0 last:pb-0">
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">
                        {a.question}
                      </dt>
                      <dd className="mt-0.5 text-sm text-plum-900">{a.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Documents */}
            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <div className="mb-4 flex items-center gap-2 text-plum-900">
                <FileText size={18} className="text-pink-dark" />
                <h2 className="font-heading text-lg font-bold">Documents</h2>
              </div>
              <Documents projectId={id} documents={documents} canManage />
            </section>

            {/* Messagerie */}
            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <div className="mb-4 flex items-center gap-2 text-plum-900">
                <MessageSquare size={18} className="text-pink-dark" />
                <h2 className="font-heading text-lg font-bold">Messagerie</h2>
              </div>
              <Messages
                projectId={id}
                meId={profile.id}
                participants={participants}
                initial={messages}
              />
            </section>
          </div>

          {/* Colonne latérale : pilotage */}
          <aside className="space-y-6">
            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <h2 className="mb-4 font-heading text-lg font-bold text-plum-900">Pilotage</h2>
              <ProjectControls
                projectId={id}
                status={project.status}
                assignedManagerId={project.assigned_manager_id}
                managers={managers}
                canAssign={isAdmin}
                clientLinked={Boolean(project.client_id)}
                clientInvitedAt={project.invited_at}
                hasClientEmail={Boolean(project.client_email)}
              />
            </section>

            {/* Journal */}
            {events.length > 0 && (
              <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
                <div className="mb-4 flex items-center gap-2 text-plum-900">
                  <Clock size={16} className="text-pink-dark" />
                  <h2 className="font-heading text-base font-bold">Activité</h2>
                </div>
                <ul className="space-y-3">
                  {events.map((e) => (
                    <li key={e.id} className="text-sm">
                      <p className="text-plum-900">{e.label}</p>
                      <p className="text-xs text-plum-400">
                        {new Date(e.created_at).toLocaleString("fr-FR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
