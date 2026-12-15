import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Users, UserCircle } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { TeamManager } from "@/components/admin/team/TeamManager";
import { ClientManager } from "@/components/admin/team/ClientManager";
import { getProfile, isAdminRole, isStaffRole } from "@/lib/auth";
import { listStaff, listClients } from "@/lib/team/actions";

export const metadata: Metadata = {
  title: "Équipe — Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");
  if (!isStaffRole(profile.role)) redirect("/admin");

  const isAdmin = isAdminRole(profile.role);
  const staff = isAdmin ? await listStaff() : [];
  const clients = await listClients();

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <Logo variant="dark" className="h-9" />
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
          <Users size={18} />
          <span className="eyebrow">Comptes & accès</span>
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
          {isAdmin ? "Comptes & accès" : "Mes clients"}
        </h1>
        <p className="mt-2 text-plum-700/80">
          {isAdmin
            ? "Gérez les comptes de l'équipe et des clients : création, modification, suppression et réinitialisation du mot de passe."
            : "Gérez les clients rattachés à vos projets : modification et réinitialisation du mot de passe."}
        </p>

        {/* Équipe interne (admins uniquement) */}
        {isAdmin && (
          <section className="mt-10">
            <div className="flex items-center gap-2 text-plum-700">
              <Users size={16} />
              <h2 className="font-heading text-lg font-bold text-plum-900">Équipe interne</h2>
            </div>
            <p className="mt-1 text-sm text-plum-700/70">
              Administrateurs et chargés de projet.
            </p>
            <div className="mt-5">
              <TeamManager
                staff={staff}
                canManage={profile.role === "super_admin"}
                meId={profile.id}
              />
            </div>
          </section>
        )}

        {/* Clients */}
        <section className="mt-12">
          <div className="flex items-center gap-2 text-plum-700">
            <UserCircle size={16} />
            <h2 className="font-heading text-lg font-bold text-plum-900">Clients</h2>
          </div>
          <p className="mt-1 text-sm text-plum-700/70">
            {isAdmin
              ? "Tous les comptes clients."
              : "Les clients rattachés à vos projets."}
          </p>
          <div className="mt-5">
            <ClientManager clients={clients} canCreate={isAdmin} />
          </div>
        </section>
      </div>
    </main>
  );
}
