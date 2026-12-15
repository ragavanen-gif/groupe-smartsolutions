"use client";

import { useEffect, useState } from "react";
import {
  Phone,
  Loader2,
  ArrowLeft,
  CalendarCheck,
  PartyPopper,
  ChevronRight,
} from "lucide-react";

type Slot = { startISO: string; time: string };
type Day = { dayKey: string; label: string; slots: Slot[] };

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-3 text-sm text-plum-900 outline-none transition-colors placeholder:text-plum-400 focus:border-pink focus:ring-2 focus:ring-pink/25";

export function BookingWidget({
  initialContact,
}: {
  initialContact?: { name?: string; email?: string; phone?: string; topic?: string };
}) {
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<Day[]>([]);
  const [dayKey, setDayKey] = useState<string>("");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({
    name: initialContact?.name ?? "",
    email: initialContact?.email ?? "",
    phone: initialContact?.phone ?? "",
    topic: initialContact?.topic ?? "",
  });
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/rendez-vous")
      .then((r) => r.json())
      .then((d: { days?: Day[] }) => {
        const list = d.days ?? [];
        setDays(list);
        if (list[0]) setDayKey(list[0].dayKey);
      })
      .catch(() => setError("Impossible de charger les créneaux."))
      .finally(() => setLoading(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return;
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/rendez-vous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startISO: slot.startISO, ...form, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Une erreur est survenue.");
        setStatus("idle");
        return;
      }
      setStatus("done");
    } catch {
      setError("Impossible d'envoyer la demande.");
      setStatus("idle");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-3xl border border-plum/10 bg-white p-8 text-center shadow-card sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-pink/10 text-pink-dark">
          <PartyPopper size={26} />
        </div>
        <h3 className="mt-5 font-heading text-2xl font-bold text-plum-900">
          Demande enregistrée&nbsp;!
        </h3>
        <p className="mx-auto mt-3 max-w-md text-plum-700/80">
          Nous vous confirmons votre créneau par email très rapidement. À très vite&nbsp;!
        </p>
      </div>
    );
  }

  const activeDay = days.find((d) => d.dayKey === dayKey);

  return (
    <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card sm:p-8">
      <div className="flex items-center gap-2 text-pink-dark">
        <Phone size={16} />
        <span className="eyebrow">Rendez-vous téléphonique</span>
      </div>

      {/* Étape 2 : formulaire une fois le créneau choisi */}
      {slot ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setSlot(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-plum-700/70 hover:text-pink"
          >
            <ArrowLeft size={15} /> Changer de créneau
          </button>

          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-pink/20 bg-pink/5 px-4 py-3">
            <CalendarCheck size={18} className="shrink-0 text-pink-dark" />
            <p className="text-sm font-semibold text-plum-900">
              {activeDay?.label} à {slot.time}
            </p>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nom complet *">
                <input
                  className={inputCls}
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Votre nom"
                />
              </Field>
              <Field label="Téléphone *">
                <input
                  className={inputCls}
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="06 12 34 56 78"
                />
              </Field>
            </div>
            <Field label="Email *">
              <input
                className={inputCls}
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="vous@email.com"
              />
            </Field>
            <Field label="Sujet de l'appel (optionnel)">
              <textarea
                className={`${inputCls} min-h-[80px] resize-y`}
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="En quelques mots, le sujet de votre appel…"
              />
            </Field>

            {error && <p className="text-sm font-medium text-pink-dark">{error}</p>}

            <button
              type="submit"
              disabled={status === "sending"}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-6 py-3.5 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {status === "sending" ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Envoi…
                </>
              ) : (
                "Réserver ce créneau"
              )}
            </button>
            <p className="text-center text-xs text-plum-700/60">
              Vos coordonnées ne servent qu'à vous rappeler pour ce rendez-vous.
            </p>
          </form>
        </div>
      ) : (
        /* Étape 1 : choix du créneau */
        <div className="mt-4">
          <h3 className="font-heading text-xl font-bold text-plum-900 sm:text-2xl">
            Choisissez un créneau d'appel
          </h3>
          <p className="mt-1.5 text-sm text-plum-700/70">
            Nous vous rappelons au moment choisi. Appel d'environ 30 minutes.
          </p>

          {loading ? (
            <div className="mt-8 flex items-center justify-center gap-2 text-plum-700/60">
              <Loader2 size={18} className="animate-spin" /> Chargement des créneaux…
            </div>
          ) : days.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-plum/15 bg-ivory p-6 text-center text-sm text-plum-700/70">
              Aucun créneau disponible pour le moment. Réessayez plus tard ou
              contactez-nous directement.
            </div>
          ) : (
            <>
              {/* Onglets jours */}
              <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
                {days.map((d) => (
                  <button
                    key={d.dayKey}
                    type="button"
                    onClick={() => setDayKey(d.dayKey)}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold capitalize transition-colors ${
                      d.dayKey === dayKey
                        ? "border-pink bg-pink text-white"
                        : "border-plum/15 bg-ivory text-plum-700 hover:border-pink/40"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              {/* Créneaux du jour */}
              <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {activeDay?.slots.map((s) => (
                  <button
                    key={s.startISO}
                    type="button"
                    onClick={() => {
                      setSlot(s);
                      setError("");
                    }}
                    className="group flex items-center justify-center gap-1 rounded-xl border border-plum/15 bg-ivory px-3 py-2.5 text-sm font-semibold text-plum-800 transition-all hover:-translate-y-0.5 hover:border-pink hover:text-pink-dark"
                  >
                    {s.time}
                    <ChevronRight
                      size={14}
                      className="opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
        {label}
      </span>
      {children}
    </label>
  );
}
