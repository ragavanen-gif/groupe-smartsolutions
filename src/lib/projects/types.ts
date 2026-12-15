export type ProjectStatus =
  | "new"
  | "contacted"
  | "in_progress"
  | "on_hold"
  | "done"
  | "lost";

export type QuizAnswer = { question: string; answer: string };

export type Project = {
  id: string;
  created_at: string;
  updated_at: string;
  status: ProjectStatus;
  title: string | null;
  project_type: string | null;
  domain: string | null;
  client_name: string | null;
  client_email: string | null;
  client_phone: string | null;
  company: string | null;
  budget: string | null;
  timeline: string | null;
  summary: string | null;
  quiz_answers: QuizAnswer[] | null;
  assigned_manager_id: string | null;
  client_id: string | null;
  invited_at: string | null;
};

export type ProjectDocument = {
  id: string;
  project_id: string;
  name: string;
  path: string;
  size: number | null;
  mime: string | null;
  uploaded_by: string | null;
  created_at: string;
};

export type ProjectMessage = {
  id: string;
  project_id: string;
  sender_id: string | null;
  body: string;
  created_at: string;
};

export type ProjectEvent = {
  id: string;
  project_id: string;
  type: string | null;
  label: string | null;
  actor_id: string | null;
  created_at: string;
};

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  new: "Nouvelle demande",
  contacted: "Contacté",
  in_progress: "En cours",
  on_hold: "En pause",
  done: "Terminé",
  lost: "Perdu",
};

export const STATUS_ORDER: ProjectStatus[] = [
  "new",
  "contacted",
  "in_progress",
  "on_hold",
  "done",
  "lost",
];

/** Couleur (classe Tailwind) par statut. */
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  new: "bg-pink/10 text-pink-dark",
  contacted: "bg-amber-100 text-amber-700",
  in_progress: "bg-blue-100 text-blue-700",
  on_hold: "bg-plum/10 text-plum-700",
  done: "bg-green-100 text-green-700",
  lost: "bg-plum/10 text-plum-400",
};
