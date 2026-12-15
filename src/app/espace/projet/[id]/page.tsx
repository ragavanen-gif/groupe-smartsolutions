import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, MessageSquare, FileText, Clock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { Messages } from "@/components/projet/Messages";
import { Documents } from "@/components/projet/Documents";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listDocuments, listMessages, listEvents } from "@/lib/projects/actions";
import { STATUS_LABELS, STATUS_STYLES, type Project } from "@/lib/projects/types";

export const metadata: Metadata = {
  title: "Mon projet — Espace client",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function EspaceProjectDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/espace/login");

  const supabase = await createClient();
  const { data: projectRow } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  const project = projectRow as Project | null;
  if (!project) notFound();

  const [documents, messages, events] = await Promise.all([
    listDocuments(id),
    listMessages(id),
    listEvents(id),
  ]);

  // Participants (client + chargé de projet) pour la messagerie.
  const participantIds = [profile.id, project.assigned_manager_id].filter(Boolean) as string[];
  const { data: participantRows } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", participantIds);
  const participants = (participantRows ?? []).map((p) => ({
    id: p.id,
    name: p.full_name || "Chargé de projet",
  }));
  if (!participants.some((p) => p.id === profile.id)) {
    participants.push({ id: profile.id, name: profile.full_name || "Moi" });
  }

  const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 lg:px-8">
          <Logo variant="dark" className="h-9" />
          <LogoutButton redirectTo="/espace/login" />
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
        <Link
          href="/espace"
          className="inline-flex items-center gap-2 text-sm text-plum-700 transition-colors hover:text-pink"
        >
          <ArrowLeft size={16} /> Mon espace
        </Link>

        <div className="mt-4">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_STYLES[project.status]}`}
          >
            {STATUS_LABELS[project.status]}
          </span>
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
          {project.title || project.project_type || "Mon projet"}
        </h1>
        <p className="mt-1 text-sm text-plum-400">
          Démarré le {dateFmt.format(new Date(project.created_at))}
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="space-y-6">
            {project.summary && (
              <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
                <h2 className="font-heading text-lg font-bold text-plum-900">Votre projet</h2>
                <p className="mt-3 whitespace-pre-line text-sm text-plum-700/85">
                  {project.summary}
                </p>
              </section>
            )}

            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <div className="mb-4 flex items-center gap-2 text-plum-900">
                <FileText size={18} className="text-pink-dark" />
                <h2 className="font-heading text-lg font-bold">Documents</h2>
              </div>
              <Documents projectId={id} documents={documents} canManage={false} />
            </section>

            <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
              <div className="mb-4 flex items-center gap-2 text-plum-900">
                <MessageSquare size={18} className="text-pink-dark" />
                <h2 className="font-heading text-lg font-bold">Échanger avec mon chargé de projet</h2>
              </div>
              <Messages
                projectId={id}
                meId={profile.id}
                participants={participants}
                initial={messages}
              />
            </section>
          </div>

          <aside>
            {events.length > 0 && (
              <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
                <div className="mb-4 flex items-center gap-2 text-plum-900">
                  <Clock size={16} className="text-pink-dark" />
                  <h2 className="font-heading text-base font-bold">Suivi</h2>
                </div>
                <ul className="space-y-3">
                  {events.map((e) => (
                    <li key={e.id} className="text-sm">
                      <p className="text-plum-900">{e.label}</p>
                      <p className="text-xs text-plum-400">
                        {new Date(e.created_at).toLocaleDateString("fr-FR")}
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
