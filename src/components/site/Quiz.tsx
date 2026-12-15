"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles, PartyPopper } from "lucide-react";
import {
  quizSteps,
  nextStepId,
  START_STEP,
  FINAL_STEP,
  type QuizStep,
} from "@/lib/quiz/flow";
import { BookingWidget } from "@/components/site/BookingWidget";

type AnswerEntry = { question: string; answer: string };

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-3 text-sm text-plum-900 outline-none transition-colors placeholder:text-plum-400 focus:border-pink focus:ring-2 focus:ring-pink/25";

export function Quiz() {
  const [currentId, setCurrentId] = useState<string>(START_STEP);
  const [history, setHistory] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [projectType, setProjectType] = useState<string>("");
  const [domain, setDomain] = useState<string>("");

  const [contact, setContact] = useState({ name: "", email: "", phone: "", company: "" });
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const step: QuizStep = quizSteps[currentId];
  const totalApprox = 6; // indicatif pour la barre
  const progress = Math.min(100, Math.round(((history.length + 1) / totalApprox) * 100));

  function goTo(nextId: string | null) {
    if (!nextId) return;
    setHistory((h) => [...h, currentId]);
    setCurrentId(nextId);
  }

  function back() {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setCurrentId(prev);
      setError("");
      return h.slice(0, -1);
    });
  }

  function chooseSingle(value: string) {
    const opt = step.options?.find((o) => o.value === value);
    if (opt?.projectType) setProjectType(opt.projectType);
    if (opt?.domain) setDomain(opt.domain);
    setAnswers((a) => ({ ...a, [step.question]: value }));
    goTo(nextStepId(step, value));
  }

  function submitText(value: string) {
    if (value.trim()) setAnswers((a) => ({ ...a, [step.question]: value.trim() }));
    goTo(nextStepId(step));
  }

  async function submitFinal() {
    if (!contact.name.trim() || !contact.email.trim()) {
      setError("Merci d'indiquer au moins votre nom et votre email.");
      return;
    }
    setStatus("sending");
    setError("");

    const answerList: AnswerEntry[] = Object.entries(answers).map(([question, answer]) => ({
      question,
      answer,
    }));

    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectType,
          domain,
          name: contact.name.trim(),
          email: contact.email.trim(),
          phone: contact.phone.trim(),
          company: contact.company.trim(),
          message: answers["Décrivez votre projet en quelques mots"] || "",
          answers: answerList,
          website, // honeypot
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Une erreur est survenue. Réessayez.");
      }
      setStatus("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue.");
      setStatus("idle");
    }
  }

  // ─── Écran de confirmation + prise de RDV ────────────────────────────────
  if (status === "done") {
    const topic =
      answers["Décrivez votre projet en quelques mots"] ||
      (projectType ? `Projet : ${projectType}` : "");
    return (
      <div className="space-y-5">
        <div className="rounded-3xl border border-plum/10 bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-pink/10 text-pink-dark">
            <PartyPopper size={26} />
          </div>
          <h3 className="mt-5 font-heading text-2xl font-bold text-plum-900">
            Merci, c'est bien reçu&nbsp;!
          </h3>
          <p className="mx-auto mt-3 max-w-md text-plum-700/80">
            Votre demande nous est parvenue. Vous pouvez aussi réserver dès maintenant un
            appel téléphonique avec un conseiller&nbsp;:
          </p>
        </div>

        <BookingWidget
          initialContact={{
            name: contact.name,
            email: contact.email,
            phone: contact.phone,
            topic,
          }}
        />
      </div>
    );
  }

  const selected = answers[step.question];

  return (
    <div className="rounded-3xl border border-plum/10 bg-white p-6 shadow-card sm:p-8">
      {/* Barre de progression */}
      <div className="mb-6 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-plum/10">
          <div
            className="brand-bar h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-plum-400">{progress}%</span>
      </div>

      <div className="flex items-center gap-2 text-pink-dark">
        <Sparkles size={16} />
        <span className="eyebrow">Qualifions votre projet</span>
      </div>
      <h3 className="mt-2 font-heading text-xl font-bold text-plum-900 sm:text-2xl">
        {step.question}
      </h3>
      {step.help && <p className="mt-1.5 text-sm text-plum-700/70">{step.help}</p>}

      <div className="mt-6">
        {/* Choix unique */}
        {step.type === "single" && step.options && (
          <div className="grid gap-3">
            {step.options.map((o) => {
              const active = selected === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => chooseSingle(o.value)}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-left text-sm font-medium transition-all hover:-translate-y-0.5 ${
                    active
                      ? "border-pink bg-pink/5 text-plum-900"
                      : "border-plum/15 bg-ivory text-plum-700 hover:border-pink/40"
                  }`}
                >
                  {o.label}
                  <ArrowRight size={16} className="shrink-0 text-pink-dark" />
                </button>
              );
            })}
          </div>
        )}

        {/* Texte libre */}
        {step.type === "text" && <TextStep step={step} initial={selected} onSubmit={submitText} />}

        {/* Coordonnées (final) */}
        {step.type === "contact" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nom complet *">
                <input
                  className={inputCls}
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                  placeholder="Votre nom"
                  autoComplete="name"
                />
              </Field>
              <Field label="Email *">
                <input
                  className={inputCls}
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  placeholder="vous@email.com"
                  autoComplete="email"
                />
              </Field>
              <Field label="Téléphone">
                <input
                  className={inputCls}
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  placeholder="06 12 34 56 78"
                  autoComplete="tel"
                />
              </Field>
              <Field label="Société">
                <input
                  className={inputCls}
                  value={contact.company}
                  onChange={(e) => setContact({ ...contact, company: e.target.value })}
                  placeholder="Nom de votre structure"
                  autoComplete="organization"
                />
              </Field>
            </div>
            {/* Honeypot anti-spam (caché) */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="absolute left-[-9999px] h-0 w-0 opacity-0"
            />
            {error && (
              <p className="rounded-xl bg-pink/10 px-4 py-3 text-sm text-pink-dark">{error}</p>
            )}
            <button
              type="button"
              onClick={submitFinal}
              disabled={status === "sending"}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-7 py-3.5 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {status === "sending" ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Envoi…
                </>
              ) : (
                <>
                  Envoyer ma demande <Check size={16} />
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {history.length > 0 && status !== "sending" && (
        <button
          type="button"
          onClick={back}
          className="mt-5 inline-flex items-center gap-1.5 text-sm text-plum-400 transition-colors hover:text-pink"
        >
          <ArrowLeft size={15} /> Précédent
        </button>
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

function TextStep({
  step,
  initial,
  onSubmit,
}: {
  step: QuizStep;
  initial?: string;
  onSubmit: (v: string) => void;
}) {
  const [value, setValue] = useState(initial ?? "");
  return (
    <div className="space-y-4">
      <textarea
        rows={4}
        className={inputCls}
        placeholder={step.placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button
        type="button"
        onClick={() => onSubmit(value)}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-pink px-7 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5"
      >
        Continuer <ArrowRight size={16} />
      </button>
    </div>
  );
}
