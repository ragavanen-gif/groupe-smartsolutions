"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-3 text-sm text-plum-900 outline-none transition-colors placeholder:text-plum-400 focus:border-pink focus:ring-2 focus:ring-pink/25";

export function ClientLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/espace";

  const [status, setStatus] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");

    setStatus("sending");
    setError("");

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Email ou mot de passe incorrect."
          : error.message
      );
      setStatus("idle");
      return;
    }

    router.replace(next);
    router.refresh();
  }

  const sending = status === "sending";

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md rounded-3xl border border-plum/10 bg-white p-8 shadow-card"
    >
      <div className="brand-bar mx-auto mb-6 h-1.5 w-16 rounded-full" />
      <h1 className="text-center font-heading text-2xl font-bold text-plum-900">Espace client</h1>
      <p className="mt-2 text-center text-sm text-plum-700/70">
        Connectez-vous pour suivre votre projet.
      </p>

      <div className="mt-7 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
            Email
          </span>
          <input name="email" type="email" required autoComplete="username" className={inputCls} placeholder="vous@email.com" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
            Mot de passe
          </span>
          <input name="password" type="password" required autoComplete="current-password" className={inputCls} placeholder="••••••••" />
        </label>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-pink/10 px-4 py-3 text-sm text-pink-dark">{error}</p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-7 py-3.5 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {sending ? (
          <>
            <Loader2 size={16} className="animate-spin" /> Connexion…
          </>
        ) : (
          <>
            Se connecter <LogIn size={16} />
          </>
        )}
      </button>

      <div className="mt-5 text-center">
        <Link href="/espace/forgot" className="text-sm text-plum-400 transition-colors hover:text-pink">
          Mot de passe oublié&nbsp;?
        </Link>
      </div>
    </form>
  );
}
