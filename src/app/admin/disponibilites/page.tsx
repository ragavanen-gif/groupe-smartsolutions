import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { AvailabilityEditor } from "@/components/admin/booking/AvailabilityEditor";
import { getProfile, isStaffRole } from "@/lib/auth";
import { listMyAvailability } from "@/lib/booking/actions";

export const metadata: Metadata = {
  title: "Mes disponibilités — Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AvailabilityPage() {
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");
  if (!isStaffRole(profile.role)) redirect("/admin");

  const { rules, exceptions } = await listMyAvailability();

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
          <CalendarClock size={18} />
          <span className="eyebrow">Disponibilités</span>
        </div>
        <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">Mes disponibilités</h1>
        <p className="mt-2 text-plum-700/80">
          Définissez quand vous pouvez prendre des rendez-vous téléphoniques. Les créneaux
          proposés aux visiteurs sont calculés à partir des disponibilités de toute l'équipe.
        </p>

        <div className="mt-8">
          <AvailabilityEditor rules={rules} exceptions={exceptions} />
        </div>
      </div>
    </main>
  );
}
