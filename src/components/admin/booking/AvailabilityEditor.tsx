"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, CalendarClock, CalendarX } from "lucide-react";
import {
  addRule,
  deleteRule,
  addException,
  deleteException,
  type AvailabilityRule,
  type AvailabilityException,
} from "@/lib/booking/actions";
import { WEEKDAYS, minutesToHhmm } from "@/lib/booking/config";

const inputCls =
  "rounded-xl border border-plum/15 bg-ivory px-3 py-2 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

const weekdayLabel = (w: number) => WEEKDAYS.find((d) => d.value === w)?.label ?? "—";

export function AvailabilityEditor({
  rules,
  exceptions,
}: {
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
}) {
  const router = useRouter();

  // Récurrent
  const [weekday, setWeekday] = useState(1);
  const [rStart, setRStart] = useState("09:00");
  const [rEnd, setREnd] = useState("12:00");
  const [rBusy, setRBusy] = useState(false);
  const [rErr, setRErr] = useState("");

  // Exception
  const [exDay, setExDay] = useState("");
  const [exStart, setExStart] = useState("09:00");
  const [exEnd, setExEnd] = useState("12:00");
  const [exKind, setExKind] = useState<"open" | "block">("block");
  const [exBusy, setExBusy] = useState(false);
  const [exErr, setExErr] = useState("");

  async function submitRule(e: React.FormEvent) {
    e.preventDefault();
    setRBusy(true);
    setRErr("");
    try {
      await addRule({ weekday, start: rStart, end: rEnd });
      router.refresh();
    } catch (err) {
      setRErr(err instanceof Error ? err.message : "Échec.");
    } finally {
      setRBusy(false);
    }
  }

  async function submitException(e: React.FormEvent) {
    e.preventDefault();
    setExBusy(true);
    setExErr("");
    try {
      await addException({ day: exDay, start: exStart, end: exEnd, kind: exKind });
      setExDay("");
      router.refresh();
    } catch (err) {
      setExErr(err instanceof Error ? err.message : "Échec.");
    } finally {
      setExBusy(false);
    }
  }

  async function removeRule(id: string) {
    await deleteRule(id);
    router.refresh();
  }
  async function removeException(id: string) {
    await deleteException(id);
    router.refresh();
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ─── Horaires récurrents ─── */}
      <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
        <div className="flex items-center gap-2 text-pink-dark">
          <CalendarClock size={18} />
          <h2 className="font-heading text-lg font-bold text-plum-900">Horaires hebdomadaires</h2>
        </div>
        <p className="mt-1 text-sm text-plum-700/70">
          Vos disponibilités récurrentes, chaque semaine.
        </p>

        <form onSubmit={submitRule} className="mt-5 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">Jour</span>
            <select
              className={inputCls}
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
            >
              {WEEKDAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">De</span>
            <input type="time" className={inputCls} value={rStart} onChange={(e) => setRStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">À</span>
            <input type="time" className={inputCls} value={rEnd} onChange={(e) => setREnd(e.target.value)} />
          </label>
          <button
            type="submit"
            disabled={rBusy}
            className="inline-flex items-center gap-1.5 rounded-full bg-pink px-4 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {rBusy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Ajouter
          </button>
        </form>
        {rErr && <p className="mt-2 text-sm text-pink-dark">{rErr}</p>}

        <div className="mt-5 space-y-2">
          {rules.length === 0 ? (
            <p className="text-sm text-plum-700/60">Aucun horaire défini.</p>
          ) : (
            rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-plum/10 bg-ivory px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-plum-900">
                  {weekdayLabel(r.weekday)} · {minutesToHhmm(r.start_min)} – {minutesToHhmm(r.end_min)}
                </span>
                <button
                  type="button"
                  onClick={() => removeRule(r.id)}
                  className="text-plum-400 transition-colors hover:text-red-600"
                  aria-label="Supprimer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* ─── Exceptions ponctuelles ─── */}
      <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
        <div className="flex items-center gap-2 text-pink-dark">
          <CalendarX size={18} />
          <h2 className="font-heading text-lg font-bold text-plum-900">Créneaux ponctuels</h2>
        </div>
        <p className="mt-1 text-sm text-plum-700/70">
          Ajoutez une disponibilité exceptionnelle ou bloquez une période (congés…).
        </p>

        <form onSubmit={submitException} className="mt-5 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">Type</span>
            <select
              className={inputCls}
              value={exKind}
              onChange={(e) => setExKind(e.target.value as "open" | "block")}
            >
              <option value="block">Bloquer</option>
              <option value="open">Ouvrir</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">Date</span>
            <input
              type="date"
              min={today}
              className={inputCls}
              value={exDay}
              onChange={(e) => setExDay(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">De</span>
            <input type="time" className={inputCls} value={exStart} onChange={(e) => setExStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">À</span>
            <input type="time" className={inputCls} value={exEnd} onChange={(e) => setExEnd(e.target.value)} />
          </label>
          <button
            type="submit"
            disabled={exBusy}
            className="inline-flex items-center gap-1.5 rounded-full bg-plum-900 px-4 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {exBusy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Ajouter
          </button>
        </form>
        {exErr && <p className="mt-2 text-sm text-pink-dark">{exErr}</p>}

        <div className="mt-5 space-y-2">
          {exceptions.length === 0 ? (
            <p className="text-sm text-plum-700/60">Aucune exception à venir.</p>
          ) : (
            exceptions.map((x) => (
              <div
                key={x.id}
                className="flex items-center justify-between rounded-xl border border-plum/10 bg-ivory px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-plum-900">
                  <span
                    className={`mr-2 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      x.kind === "block"
                        ? "bg-red-50 text-red-600"
                        : "bg-green-50 text-green-700"
                    }`}
                  >
                    {x.kind === "block" ? "Bloqué" : "Ouvert"}
                  </span>
                  {new Date(x.day + "T00:00:00").toLocaleDateString("fr-FR", {
                    weekday: "short",
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  · {minutesToHhmm(x.start_min)} – {minutesToHhmm(x.end_min)}
                </span>
                <button
                  type="button"
                  onClick={() => removeException(x.id)}
                  className="text-plum-400 transition-colors hover:text-red-600"
                  aria-label="Supprimer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
