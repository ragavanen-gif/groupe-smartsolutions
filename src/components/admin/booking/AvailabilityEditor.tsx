"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, CalendarClock, CalendarX, Save, Check } from "lucide-react";
import {
  setWeeklyAvailability,
  addException,
  deleteException,
  type AvailabilityRule,
  type AvailabilityException,
} from "@/lib/booking/actions";
import { WEEKDAYS, minutesToHhmm } from "@/lib/booking/config";

const inputCls =
  "rounded-xl border border-plum/15 bg-ivory px-3 py-2 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

export function AvailabilityEditor({
  rules,
  exceptions,
}: {
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
}) {
  const router = useRouter();

  // ── État initial de la disponibilité générale, déduit des règles ──
  const initialDays = Array.from(new Set(rules.map((r) => r.weekday)));
  const initialStart = rules.length ? minutesToHhmm(rules[0].start_min) : "09:00";
  const initialEnd = rules.length ? minutesToHhmm(rules[0].end_min) : "18:00";

  const [days, setDays] = useState<number[]>(initialDays);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [savingGen, setSavingGen] = useState(false);
  const [savedGen, setSavedGen] = useState(false);
  const [genErr, setGenErr] = useState("");

  // ── Indisponibilités ──
  const [exDay, setExDay] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [exStart, setExStart] = useState("09:00");
  const [exEnd, setExEnd] = useState("18:00");
  const [exBusy, setExBusy] = useState(false);
  const [exErr, setExErr] = useState("");

  function toggleDay(value: number) {
    setSavedGen(false);
    setDays((d) => (d.includes(value) ? d.filter((x) => x !== value) : [...d, value]));
  }

  async function saveGeneral() {
    setSavingGen(true);
    setGenErr("");
    setSavedGen(false);
    try {
      await setWeeklyAvailability({ days, start, end });
      setSavedGen(true);
      router.refresh();
    } catch (e) {
      setGenErr(e instanceof Error ? e.message : "Échec.");
    } finally {
      setSavingGen(false);
    }
  }

  async function submitException(e: React.FormEvent) {
    e.preventDefault();
    setExBusy(true);
    setExErr("");
    try {
      await addException({
        day: exDay,
        start: allDay ? "00:00" : exStart,
        end: allDay ? "23:59" : exEnd,
        kind: "block",
      });
      setExDay("");
      router.refresh();
    } catch (err) {
      setExErr(err instanceof Error ? err.message : "Échec.");
    } finally {
      setExBusy(false);
    }
  }

  async function removeException(id: string) {
    await deleteException(id);
    router.refresh();
  }

  const today = new Date().toISOString().slice(0, 10);
  const blocks = exceptions.filter((x) => x.kind === "block");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ─── Disponibilité générale ─── */}
      <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
        <div className="flex items-center gap-2 text-pink-dark">
          <CalendarClock size={18} />
          <h2 className="font-heading text-lg font-bold text-plum-900">Disponibilité générale</h2>
        </div>
        <p className="mt-1 text-sm text-plum-700/70">
          Cochez vos jours disponibles et indiquez vos horaires. C&apos;est votre base
          hebdomadaire&nbsp;; ajoutez ensuite vos absences ponctuelles à droite.
        </p>

        <div className="mt-5">
          <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">
            Jours disponibles
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => {
              const active = days.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  title={d.label}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "border-pink bg-pink text-white"
                      : "border-plum/15 bg-ivory text-plum-700 hover:border-pink/40"
                  }`}
                >
                  {d.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">De</span>
            <input
              type="time"
              className={inputCls}
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setSavedGen(false);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">À</span>
            <input
              type="time"
              className={inputCls}
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setSavedGen(false);
              }}
            />
          </label>
        </div>

        {genErr && <p className="mt-3 text-sm text-pink-dark">{genErr}</p>}

        <button
          type="button"
          onClick={saveGeneral}
          disabled={savingGen}
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-pink px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {savingGen ? (
            <Loader2 size={15} className="animate-spin" />
          ) : savedGen ? (
            <Check size={15} />
          ) : (
            <Save size={15} />
          )}
          {savedGen ? "Enregistré" : "Enregistrer ma disponibilité"}
        </button>

        {days.length === 0 && (
          <p className="mt-3 text-xs text-amber-600">
            Aucun jour coché&nbsp;: vous n&apos;apparaîtrez disponible sur aucun créneau.
          </p>
        )}
      </section>

      {/* ─── Indisponibilités ponctuelles ─── */}
      <section className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
        <div className="flex items-center gap-2 text-pink-dark">
          <CalendarX size={18} />
          <h2 className="font-heading text-lg font-bold text-plum-900">Indisponibilités</h2>
        </div>
        <p className="mt-1 text-sm text-plum-700/70">
          Bloquez une date précise (congés, réunion…). Elle sera retirée de vos créneaux.
        </p>

        <form onSubmit={submitException} className="mt-5 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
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
            {!allDay && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">De</span>
                  <input type="time" className={inputCls} value={exStart} onChange={(e) => setExStart(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-[0.1em] text-plum-400">À</span>
                  <input type="time" className={inputCls} value={exEnd} onChange={(e) => setExEnd(e.target.value)} />
                </label>
              </>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm text-plum-700">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="h-4 w-4 rounded border-plum/30 text-pink focus:ring-pink"
            />
            Toute la journée
          </label>

          <button
            type="submit"
            disabled={exBusy}
            className="inline-flex items-center gap-1.5 rounded-full bg-plum-900 px-4 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {exBusy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Bloquer cette date
          </button>
        </form>
        {exErr && <p className="mt-2 text-sm text-pink-dark">{exErr}</p>}

        <div className="mt-5 space-y-2">
          {blocks.length === 0 ? (
            <p className="text-sm text-plum-700/60">Aucune indisponibilité à venir.</p>
          ) : (
            blocks.map((x) => {
              const isFullDay = x.start_min <= 0 && x.end_min >= 1439;
              return (
                <div
                  key={x.id}
                  className="flex items-center justify-between rounded-xl border border-plum/10 bg-ivory px-4 py-2.5 text-sm"
                >
                  <span className="font-medium text-plum-900">
                    <span className="mr-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
                      Bloqué
                    </span>
                    {new Date(x.day + "T00:00:00").toLocaleDateString("fr-FR", {
                      weekday: "short",
                      day: "numeric",
                      month: "long",
                    })}
                    {isFullDay
                      ? " · toute la journée"
                      : ` · ${minutesToHhmm(x.start_min)} – ${minutesToHhmm(x.end_min)}`}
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
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
