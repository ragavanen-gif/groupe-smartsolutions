"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { postMessage } from "@/lib/projects/actions";
import type { ProjectMessage } from "@/lib/projects/types";

type Participant = { id: string; name: string };

export function Messages({
  projectId,
  meId,
  participants,
  initial,
}: {
  projectId: string;
  meId: string;
  participants: Participant[];
  initial: ProjectMessage[];
}) {
  const [messages, setMessages] = useState<ProjectMessage[]>(initial);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const nameById = new Map(participants.map((p) => [p.id, p.name]));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Abonnement temps réel aux nouveaux messages du projet.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`project-messages-${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "project_messages",
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const row = payload.new as ProjectMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === row.id) ? prev : [...prev, row]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId]);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const optimistic: ProjectMessage = {
      id: `tmp-${Date.now()}`,
      project_id: projectId,
      sender_id: meId,
      body: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setBody("");
    try {
      await postMessage(projectId, text);
    } catch {
      // en cas d'échec, retire l'optimiste
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setBody(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[26rem] flex-col rounded-2xl border border-plum/10 bg-white">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-plum-400">
            Aucun message pour le moment. Démarrez la conversation.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === meId;
            const author = m.sender_id ? nameById.get(m.sender_id) || "Participant" : "Système";
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    mine
                      ? "bg-pink text-white"
                      : "border border-plum/10 bg-ivory text-plum-900"
                  }`}
                >
                  {!mine && (
                    <span className="mb-0.5 block text-[0.7rem] font-semibold text-pink-dark">
                      {author}
                    </span>
                  )}
                  <span className="whitespace-pre-line">{m.body}</span>
                  <span
                    className={`mt-1 block text-[0.65rem] ${
                      mine ? "text-white/70" : "text-plum-400"
                    }`}
                  >
                    {new Date(m.created_at).toLocaleString("fr-FR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-end gap-2 border-t border-plum/10 p-3">
        <textarea
          rows={1}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Écrivez votre message…"
          className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-plum/15 bg-ivory px-4 py-2.5 text-sm text-plum-900 outline-none focus:border-pink focus:ring-2 focus:ring-pink/25"
        />
        <button
          type="button"
          onClick={send}
          disabled={sending || !body.trim()}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pink text-white transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Envoyer"
        >
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        </button>
      </div>
    </div>
  );
}
