"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Loader2, Check, Copy } from "lucide-react";
import { createClientAccount, type CreateStaffResult } from "@/lib/team/actions";
import { AccountRow } from "./AccountRow";
import type { Profile } from "@/lib/auth";

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-2.5 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

export function ClientManager({
  clients,
  canCreate,
}: {
  clients: Profile[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CreateStaffResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setRes(null);
    try {
      const r = await createClientAccount({ email, fullName });
      setRes(r);
      setEmail("");
      setFullName("");
      router.refresh();
    } catch (err) {
      setRes({
        ok: false,
        emailSent: false,
        message: err instanceof Error ? err.message : "Échec de la création.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      {/* Liste des clients */}
      <div className="space-y-3">
        {clients.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-plum/15 bg-white p-6 text-sm text-plum-700/70">
            Aucun client pour le moment.
          </div>
        ) : (
          clients.map((c) => (
            <AccountRow key={c.id} account={c} kind="client" canManage isSelf={false} />
          ))
        )}
      </div>

      {/* Formulaire de création (admins uniquement) */}
      {canCreate ? (
        <aside className="h-fit rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
          <h3 className="font-heading text-lg font-bold text-plum-900">Nouveau client</h3>
          <p className="mt-1 text-sm text-plum-700/70">
            Le client reçoit un email pour activer son espace et définir son mot de passe.
          </p>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
                Nom complet
              </label>
              <input
                className={inputCls}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Prénom Nom"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
                Email
              </label>
              <input
                className={inputCls}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="client@email.com"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-14px_rgba(233,30,99,0.6)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Création…
                </>
              ) : (
                <>
                  <UserPlus size={16} /> Créer le client
                </>
              )}
            </button>
          </form>

          {res && (
            <div
              className={`mt-4 rounded-xl px-4 py-3 text-sm ${
                res.ok ? "bg-green-50 text-green-700" : "bg-pink/10 text-pink-dark"
              }`}
            >
              <p>{res.message}</p>
              {res.actionLink && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(res.actionLink!);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-plum-900"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? "Lien copié" : "Copier le lien d'activation"}
                </button>
              )}
            </div>
          )}
        </aside>
      ) : (
        <aside className="h-fit rounded-2xl border border-dashed border-plum/15 bg-white p-6 text-sm text-plum-700/70">
          Vous gérez ici les clients rattachés à vos projets. La création de nouveaux
          comptes clients se fait depuis la fiche projet (« Inviter le client ») ou par un
          administrateur.
        </aside>
      )}
    </div>
  );
}
