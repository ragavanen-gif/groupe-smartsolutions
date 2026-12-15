"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Phone, Mail, UserCheck, Check, X, Clock } from "lucide-react";
import {
  assignAppointment,
  updateAppointmentStatus,
  type Appointment,
} from "@/lib/booking/actions";

type StaffOpt = { id: string; name: string };

const STATUS: Record<Appointment["status"], { label: string; cls: string }> = {
  pending: { label: "À attribuer", cls: "bg-amber-50 text-amber-700" },
  confirmed: { label: "Confirmé", cls: "bg-green-50 text-green-700" },
  done: { label: "Effectué", cls: "bg-plum/5 text-plum-700" },
  cancelled: { label: "Annulé", cls: "bg-red-50 text-red-600" },
};

function whenLabel(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function AppointmentsManager({
  appointments,
  isAdmin,
  staff,
  freeByAppt,
  staffNames,
}: {
  appointments: Appointment[];
  isAdmin: boolean;
  staff: StaffOpt[];
  freeByAppt: Record<string, StaffOpt[]>;
  staffNames: Record<string, string>;
}) {
  if (appointments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-plum/15 bg-white p-8 text-center text-sm text-plum-700/70">
        Aucun rendez-vous pour le moment.
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {appointments.map((a) => (
        <AppointmentCard
          key={a.id}
          appt={a}
          isAdmin={isAdmin}
          staff={staff}
          freeStaff={freeByAppt[a.id] ?? []}
          staffNames={staffNames}
        />
      ))}
    </div>
  );
}

function AppointmentCard({
  appt,
  isAdmin,
  staff,
  freeStaff,
  staffNames,
}: {
  appt: Appointment;
  isAdmin: boolean;
  staff: StaffOpt[];
  freeStaff: StaffOpt[];
  staffNames: Record<string, string>;
}) {
  const router = useRouter();
  const options = freeStaff.length ? freeStaff : staff;
  const [choice, setChoice] = useState<string>(options[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const st = STATUS[appt.status];
  const past = new Date(appt.starts_at).getTime() < Date.now();

  async function assign() {
    if (!choice) return;
    setBusy(true);
    setErr("");
    try {
      await assignAppointment(appt.id, choice);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Échec.");
      setBusy(false);
    }
  }

  async function setStatus(status: Appointment["status"]) {
    setBusy(true);
    setErr("");
    try {
      await updateAppointmentStatus(appt.id, status);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Échec.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-plum/10 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-plum-900">
            <Clock size={15} className="text-pink-dark" />
            <span className="font-heading text-base font-bold capitalize">
              {whenLabel(appt.starts_at)}
            </span>
            {past && <span className="text-xs text-plum-400">(passé)</span>}
          </div>
          <p className="mt-1 font-medium text-plum-900">{appt.name}</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-plum-700/80">
            <a href={`tel:${appt.phone ?? ""}`} className="inline-flex items-center gap-1.5 hover:text-pink">
              <Phone size={13} /> {appt.phone || "—"}
            </a>
            <a href={`mailto:${appt.email}`} className="inline-flex items-center gap-1.5 hover:text-pink">
              <Mail size={13} /> {appt.email}
            </a>
          </div>
          {appt.topic && (
            <p className="mt-2 rounded-lg bg-ivory px-3 py-2 text-sm text-plum-700/90">{appt.topic}</p>
          )}
          {appt.assigned_staff_id && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-plum-700">
              <UserCheck size={14} className="text-green-600" />
              Attribué à <strong>{staffNames[appt.assigned_staff_id] ?? "—"}</strong>
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>
          {st.label}
        </span>
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-plum/5 pt-4">
        {isAdmin && (appt.status === "pending" || appt.status === "confirmed") && (
          <>
            <select
              className="rounded-xl border border-plum/15 bg-ivory px-3 py-2 text-sm text-plum-900 outline-none focus:border-pink"
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
            >
              {options.length === 0 && <option value="">Aucun conseiller</option>}
              {options.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={assign}
              disabled={busy || !choice}
              className="inline-flex items-center gap-1.5 rounded-full bg-pink px-4 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <UserCheck size={14} />}
              {appt.status === "pending" ? "Attribuer & confirmer" : "Réattribuer"}
            </button>
            {freeStaff.length === 0 && (
              <span className="text-xs text-amber-600">
                Aucun conseiller libre sur ce créneau — attribution manuelle possible.
              </span>
            )}
          </>
        )}

        {(appt.status === "confirmed" || appt.status === "pending") && (
          <>
            <button
              type="button"
              onClick={() => setStatus("done")}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full border border-plum/15 bg-ivory px-3 py-2 text-sm font-semibold text-plum-700 transition-colors hover:border-green-500 hover:text-green-700 disabled:opacity-60"
            >
              <Check size={14} /> Effectué
            </button>
            <button
              type="button"
              onClick={() => setStatus("cancelled")}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full border border-plum/15 bg-ivory px-3 py-2 text-sm font-semibold text-plum-700 transition-colors hover:border-red-400 hover:text-red-600 disabled:opacity-60"
            >
              <X size={14} /> Annuler
            </button>
          </>
        )}
        {err && <span className="text-sm text-pink-dark">{err}</span>}
      </div>
    </div>
  );
}
