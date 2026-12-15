import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Phone, CalendarClock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { AppointmentsManager } from "@/components/admin/booking/AppointmentsManager";
import { getProfile, isStaffRole, isAdminRole } from "@/lib/auth";
import { listAppointments, listStaffProfiles } from "@/lib/booking/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { staffFreeAt, type AvailRule, type AvailException } from "@/lib/booking/slots";
import { SLOT_MINUTES } from "@/lib/booking/config";

export const metadata: Metadata = {
  title: "Rendez-vous — Administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type StaffOpt = { id: string; name: string };

export default async function AppointmentsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/admin/login");
  if (!isStaffRole(profile.role)) redirect("/admin");

  const isAdmin = isAdminRole(profile.role);
  const appointments = await listAppointments();

  const staff: StaffOpt[] = [];
  const staffNames: Record<string, string> = {};
  const freeByAppt: Record<string, StaffOpt[]> = {};

  if (isAdmin) {
    const staffProfiles = await listStaffProfiles();
    for (const s of staffProfiles) {
      const name = s.full_name || s.email || "—";
      staff.push({ id: s.id, name });
      staffNames[s.id] = name;
    }

    const admin = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);
    const [{ data: rules }, { data: exc }] = await Promise.all([
      admin.from("availability_rules").select("staff_id, weekday, start_min, end_min"),
      admin
        .from("availability_exceptions")
        .select("staff_id, day, start_min, end_min, kind")
        .gte("day", today),
    ]);

    for (const a of appointments) {
      if (a.status !== "pending" && a.status !== "confirmed") continue;
      const free = staffFreeAt({
        startISO: a.starts_at,
        slotMinutes: SLOT_MINUTES,
        rules: (rules as AvailRule[]) ?? [],
        exceptions: (exc as AvailException[]) ?? [],
      });
      freeByAppt[a.id] = [...free]
        .filter((id) => staffNames[id])
        .map((id) => ({ id, name: staffNames[id] }));
    }
  } else {
    staffNames[profile.id] = profile.full_name || profile.email || "—";
  }

  const pendingCount = appointments.filter((a) => a.status === "pending").length;

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 lg:px-8">
          <Logo variant="dark" className="h-9" />
          <div className="flex items-center gap-3">
            <Link
              href="/admin/disponibilites"
              className="hidden items-center gap-1.5 text-sm text-plum-700 hover:text-pink sm:inline-flex"
            >
              <CalendarClock size={15} /> Mes disponibilités
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-sm text-plum-700 transition-colors hover:text-pink"
        >
          <ArrowLeft size={16} /> Retour
        </Link>

        <div className="mt-4 flex items-center gap-2 text-pink-dark">
          <Phone size={18} />
          <span className="eyebrow">Rendez-vous</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="mt-2 font-heading text-3xl font-bold text-plum-900">
            {isAdmin ? "Rendez-vous téléphoniques" : "Mes rendez-vous"}
          </h1>
          <Link
            href="/admin/disponibilites"
            className="inline-flex items-center gap-1.5 rounded-full border border-plum/15 bg-white px-4 py-2 text-sm font-semibold text-plum-700 transition-colors hover:border-pink hover:text-pink sm:hidden"
          >
            <CalendarClock size={15} /> Mes disponibilités
          </Link>
        </div>
        <p className="mt-2 text-plum-700/80">
          {isAdmin
            ? pendingCount > 0
              ? `${pendingCount} demande(s) à attribuer.`
              : "Les demandes de rendez-vous apparaissent ici pour attribution."
            : "Les rendez-vous qui vous sont attribués."}
        </p>

        <div className="mt-8">
          <AppointmentsManager
            appointments={appointments}
            isAdmin={isAdmin}
            staff={staff}
            freeByAppt={freeByAppt}
            staffNames={staffNames}
          />
        </div>
      </div>
    </main>
  );
}
