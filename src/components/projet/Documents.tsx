"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Download, Trash2, UploadCloud, Loader2 } from "lucide-react";
import { uploadDocument, deleteDocument, getDocumentUrl } from "@/lib/projects/actions";
import type { ProjectDocument } from "@/lib/projects/types";

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function Documents({
  projectId,
  documents,
  canManage,
}: {
  projectId: string;
  documents: ProjectDocument[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("projectId", projectId);
      fd.append("file", file);
      await uploadDocument(fd);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'envoi.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function download(path: string) {
    const url = await getDocumentUrl(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  function remove(doc: ProjectDocument) {
    if (!confirm(`Supprimer « ${doc.name} » ?`)) return;
    startTransition(async () => {
      await deleteDocument(doc.id, doc.path, projectId);
      router.refresh();
    });
  }

  return (
    <div>
      {canManage && (
        <label className="mb-4 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-plum/20 bg-ivory px-5 py-4 text-sm font-medium text-plum-700 transition-colors hover:border-pink/50 hover:text-pink-dark">
          {uploading ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Envoi en cours…
            </>
          ) : (
            <>
              <UploadCloud size={18} /> Ajouter un document
            </>
          )}
          <input type="file" className="hidden" onChange={onFile} disabled={uploading} />
        </label>
      )}

      {error && (
        <p className="mb-3 rounded-xl bg-pink/10 px-4 py-3 text-sm text-pink-dark">{error}</p>
      )}

      {documents.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-plum/15 bg-white p-6 text-center text-sm text-plum-700/70">
          Aucun document pour le moment.
        </p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center gap-3 rounded-xl border border-plum/10 bg-white px-4 py-3"
            >
              <FileText size={18} className="shrink-0 text-pink-dark" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-plum-900">{doc.name}</p>
                <p className="text-xs text-plum-400">
                  {formatSize(doc.size)} ·{" "}
                  {new Date(doc.created_at).toLocaleDateString("fr-FR")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => download(doc.path)}
                className="rounded-lg p-2 text-plum-700 transition-colors hover:bg-ivory hover:text-pink"
                aria-label="Télécharger"
              >
                <Download size={16} />
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={() => remove(doc)}
                  disabled={pending}
                  className="rounded-lg p-2 text-plum-400 transition-colors hover:bg-pink/10 hover:text-pink-dark disabled:opacity-50"
                  aria-label="Supprimer"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
