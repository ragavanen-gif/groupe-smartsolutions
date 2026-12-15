"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-3 text-sm text-plum-900 outline-none transition-colors placeholder:text-plum-400 focus:border-pink focus:ring-2 focus:ring-pink/25";

export function ClientForgotForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    setStatus("sending");
    setError("");

    const supabase = createClient();
    const redirectTo = `${window.location.origin}/espace/callback?next=/espace/activer`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

    if (error) {
      setError(error.message);
      setStatus("idle");
      return;
    }
    setStatus("done");
  }

  if (status === "done") {
    return (
      <div className="w-full max-w-md rounded-3xl border border-plum/10 bg-white p-8 text-center shadow-card">
        <h1 className="font-heading text-2xl font-bold text-plum-900">Email envoyé</h1>
        <p className="mt-3 text-sm text-plum-700/70">
          Si un compte existe, vous recevrez un lien pour réinitialiser votre mot de passe.
        </p>
        <Link href="/espace/login" className="mt-6 inline-block text-sm text-pink-dark hover:underline">
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md rounded-3xl border border-plum/10 bg-white p-8 shadow-card"
    >
      <div className="brand-bar mx-auto mb-6 h-1.5 w-16 rounded-full" />
      <h1 className="text-center font-heading text-2xl font-bold text-plum-900">
        Mot de passe oublié
      </h1>
      <p className="mt-2 text-center text-sm text-plum-700/70">
        Indiquez votre email, nous vous enverrons un lien.
      </p>

      <label className="mt-7 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
          Email
        </span>
        <input name="email" type="email" required className={inputCls} placeholder="vous@email.com" />
      </label>

      {error && (
        <p className="mt-4 rounded-xl bg-pink/10 px-4 py-3 text-sm text-pink-dark">{error}</p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-7 py-3.5 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5 disabled:opacity-70"
      >
        {status === "sending" ? (
          <>
            <Loader2 size={16} className="animate-spin" /> Envoi…
          </>
        ) : (
          <>
            Envoyer le lien <Mail size={16} />
          </>
        )}
      </button>

      <div className="mt-5 text-center">
        <Link href="/espace/login" className="text-sm text-plum-400 transition-colors hover:text-pink">
          Retour à la connexion
        </Link>
      </div>
    </form>
  );
}
