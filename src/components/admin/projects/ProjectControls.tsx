"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus, Check, Copy } from "lucide-react";
import {
  updateProjectStatus,
  assignManager,
  inviteClient,
  type InviteResult,
} from "@/lib/projects/actions";
import { STATUS_LABELS, STATUS_ORDER, type ProjectStatus } from "@/lib/projects/types";

type Manager = { id: string; full_name: string | null; email: string | null };

const selectCls =
  "w-full rounded-xl border border-plum/15 bg-ivory px-4 py-2.5 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25";

export function ProjectControls({
  projectId,
  status,
  assignedManagerId,
  managers,
  canAssign,
  clientLinked,
  clientInvitedAt,
  hasClientEmail,
}: {
  projectId: string;
  status: ProjectStatus;
  assignedManagerId: string | null;
  managers: Manager[];
  canAssign: boolean;
  clientLinked: boolean;
  clientInvitedAt: string | null;
  hasClientEmail: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [inviting, setInviting] = useState(false);
  const [inviteRes, setInviteRes] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);

  function changeStatus(next: ProjectStatus) {
    startTransition(async () => {
      await updateProjectStatus(projectId, next);
      router.refresh();
    });
  }

  function changeManager(id: string) {
    startTransition(async () => {
      await assignManager(projectId, id || null);
      router.refresh();
    });
  }

  async function doInvite() {
    setInviting(true);
    setInviteRes(null);
    try {
      const res = await inviteClient(projectId);
      setInviteRes(res);
      router.refresh();
    } catch (e) {
      setInviteRes({
        ok: false,
        emailSent: false,
        message: e instanceof Error ? e.message : "Échec de l'invitation.",
      });
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Statut */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
          Statut
        </label>
        <select
          className={selectCls}
          value={status}
          disabled={pending}
          onChange={(e) => changeStatus(e.target.value as ProjectStatus)}
        >
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {/* Assignation (admin uniquement) */}
      {canAssign && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
            Chargé de projet
          </label>
          <select
            className={selectCls}
            value={assignedManagerId ?? ""}
            disabled={pending}
            onChange={(e) => changeManager(e.target.value)}
          >
            <option value="">— Non assigné —</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name || m.email}
              </option>
            ))}
          </select>
          {managers.length === 0 && (
            <p className="mt-1.5 text-xs text-plum-400">
              Aucun chargé de projet. Créez-en un dans « Équipe ».
            </p>
          )}
        </div>
      )}

      {/* Invitation client */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-plum-400">
          Accès client
        </label>
        {clientLinked ? (
          <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
            <Check size={14} className="mr-1 inline" />
            Client invité{clientInvitedAt ? ` le ${new Date(clientInvitedAt).toLocaleDateString("fr-FR")}` : ""}.
          </p>
        ) : (
          <p className="mb-2 text-sm text-plum-700/70">
            Le client n'a pas encore d'accès à son espace de suivi.
          </p>
        )}
        <button
          type="button"
          onClick={doInvite}
          disabled={inviting || !hasClientEmail}
          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full border border-pink/40 bg-pink/5 px-5 py-2.5 text-sm font-semibold text-pink-dark transition-colors hover:bg-pink/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {inviting ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Génération…
            </>
          ) : (
            <>
              <UserPlus size={16} /> {clientLinked ? "Renvoyer l'invitation" : "Inviter le client"}
            </>
          )}
        </button>
        {!hasClientEmail && (
          <p className="mt-1.5 text-xs text-plum-400">Aucun email client sur ce projet.</p>
        )}

        {inviteRes && (
          <div
            className={`mt-3 rounded-xl px-4 py-3 text-sm ${
              inviteRes.ok ? "bg-green-50 text-green-700" : "bg-pink/10 text-pink-dark"
            }`}
          >
            <p>{inviteRes.message}</p>
            {inviteRes.actionLink && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(inviteRes.actionLink!);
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
      </div>
    </div>
  );
}
