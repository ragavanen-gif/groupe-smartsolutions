"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Loader2, Check, Copy } from "lucide-react";
import { createStaff, type CreateStaffResult } from "@/lib/team/actions";
import { AccountRow } from "./AccountRow";
import type { Profile } from "@/lib/auth";

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-2.5 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

export function TeamManager({
  staff,
  canManage,
  meId,
}: {
  staff: Profile[];
  canManage: boolean;
  meId: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"manager" | "admin">("manager");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CreateStaffResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setRes(null);
    try {
      const r = await createStaff({ email, fullName, role });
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
      {/* Liste des comptes */}
      <div className="space-y-3">
        {staff.map((s) => (
          <AccountRow
            key={s.id}
            account={s}
            kind="staff"
            canManage={canManage}
            isSelf={s.id === meId}
          />
        ))}
      </div>

      {/* Formulaire de création */}
      {canManage ? (
        <aside className="rounded-2xl border border-plum/10 bg-white p-6 shadow-card">
          <h2 className="font-heading text-lg font-bold text-plum-900">Nouveau compte</h2>
          <p className="mt-1 text-sm text-plum-700/70">
            Le compte reçoit un email pour définir son mot de passe.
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
                placeholder="personne@email.com"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
                Rôle
              </label>
              <select
                className={inputCls}
                value={role}
                onChange={(e) => setRole(e.target.value as "manager" | "admin")}
              >
                <option value="manager">Chargé de projet</option>
                <option value="admin">Administrateur</option>
              </select>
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
                  <UserPlus size={16} /> Créer le compte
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
        <aside className="rounded-2xl border border-dashed border-plum/15 bg-white p-6 text-sm text-plum-700/70">
          Seul le super administrateur peut créer des comptes.
        </aside>
      )}
    </div>
  );
}
