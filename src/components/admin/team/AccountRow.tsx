"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Check,
  Copy,
  Pencil,
  Trash2,
  KeyRound,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  updateStaff,
  deleteStaff,
  updateClient,
  deleteClient,
  sendPasswordReset,
  type ResetResult,
} from "@/lib/team/actions";
import type { Profile, Role } from "@/lib/auth";

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super admin",
  admin: "Administrateur",
  manager: "Chargé de projet",
  client: "Client",
};

const inputCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-2.5 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

type Feedback = { ok: boolean; text: string; link?: string } | null;

export function AccountRow({
  account,
  kind,
  canManage,
  isSelf,
}: {
  account: Profile;
  kind: "staff" | "client";
  canManage: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(account.full_name ?? "");
  const [email, setEmail] = useState(account.email ?? "");
  const [role, setRole] = useState<"admin" | "manager">(
    account.role === "admin" ? "admin" : "manager"
  );
  const [busy, setBusy] = useState<null | "save" | "reset" | "delete">(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState<Feedback>(null);
  const [copied, setCopied] = useState(false);

  const canEditRole = kind === "staff" && !isSelf;

  async function save() {
    setBusy("save");
    setMsg(null);
    try {
      if (kind === "staff") {
        await updateStaff(account.id, {
          fullName,
          email,
          role: canEditRole ? role : undefined,
        });
      } else {
        await updateClient(account.id, { fullName, email });
      }
      setEditing(false);
      setMsg({ ok: true, text: "Modifications enregistrées." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Échec de l'enregistrement." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    setMsg(null);
    try {
      if (kind === "staff") await deleteStaff(account.id);
      else await deleteClient(account.id);
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Échec de la suppression." });
      setBusy(null);
      setConfirmDel(false);
    }
  }

  async function reset() {
    setBusy("reset");
    setMsg(null);
    try {
      const r: ResetResult = await sendPasswordReset(account.id);
      setMsg({ ok: true, text: r.message, link: r.actionLink });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Échec de l'envoi." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-2xl border border-plum/10 bg-white p-4 shadow-card">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-pink/10 text-pink-dark">
          {kind === "staff" ? <ShieldCheck size={18} /> : <User size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-plum-900">
            {account.full_name || "—"}
            {isSelf && <span className="ml-2 text-xs text-plum-400">(vous)</span>}
          </p>
          <p className="truncate text-sm text-plum-700/70">{account.email}</p>
        </div>
        <span className="rounded-full bg-plum/5 px-3 py-1 text-xs font-semibold text-plum-700">
          {ROLE_LABELS[account.role]}
        </span>
      </div>

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={reset}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 rounded-lg border border-plum/15 bg-ivory px-3 py-1.5 text-xs font-semibold text-plum-700 transition-colors hover:border-pink hover:text-pink-dark disabled:opacity-60"
        >
          {busy === "reset" ? <Loader2 size={13} className="animate-spin" /> : <KeyRound size={13} />}
          Réinitialiser le mot de passe
        </button>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setMsg(null);
            }}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-plum/15 bg-ivory px-3 py-1.5 text-xs font-semibold text-plum-700 transition-colors hover:border-pink hover:text-pink-dark disabled:opacity-60"
          >
            {editing ? <X size={13} /> : <Pencil size={13} />}
            {editing ? "Fermer" : "Modifier"}
          </button>
        )}

        {canManage && !isSelf && (
          confirmDel ? (
            <span className="inline-flex items-center gap-2">
              <span className="text-xs text-plum-700/80">Confirmer ?</span>
              <button
                type="button"
                onClick={remove}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                {busy === "delete" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Trash2 size={13} />
                )}
                Oui, supprimer
              </button>
              <button
                type="button"
                onClick={() => setConfirmDel(false)}
                disabled={busy !== null}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-plum-700/70 hover:text-plum-900"
              >
                Annuler
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDel(true)}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:opacity-60"
            >
              <Trash2 size={13} /> Supprimer
            </button>
          )
        )}
      </div>

      {/* Formulaire d'édition */}
      {editing && canManage && (
        <div className="mt-4 space-y-3 border-t border-plum/10 pt-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
              Nom complet
            </label>
            <input
              className={inputCls}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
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
              placeholder="personne@email.com"
            />
          </div>
          {canEditRole && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
                Rôle
              </label>
              <select
                className={inputCls}
                value={role}
                onChange={(e) => setRole(e.target.value as "admin" | "manager")}
              >
                <option value="manager">Chargé de projet</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {busy === "save" ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Enregistrement…
                </>
              ) : (
                <>
                  <Check size={15} /> Enregistrer
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setFullName(account.full_name ?? "");
                setEmail(account.email ?? "");
                setRole(account.role === "admin" ? "admin" : "manager");
              }}
              disabled={busy !== null}
              className="rounded-full px-5 py-2.5 text-sm font-semibold text-plum-700/70 hover:text-plum-900"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Feedback */}
      {msg && (
        <div
          className={`mt-3 rounded-xl px-4 py-3 text-sm ${
            msg.ok ? "bg-green-50 text-green-700" : "bg-pink/10 text-pink-dark"
          }`}
        >
          <p>{msg.text}</p>
          {msg.link && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(msg.link!);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-plum-900"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Lien copié" : "Copier le lien"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
