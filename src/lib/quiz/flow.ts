/**
 * Quiz de qualification adaptatif (page d'accueil).
 * Parcours « config-driven » : chaque étape pointe vers la suivante ;
 * les options d'une question « single » peuvent brancher vers des étapes
 * différentes selon la réponse (parcours propre à chaque type de projet).
 */

export type QuizFieldType = "single" | "multi" | "text" | "contact";

export type QuizOption = {
  label: string;
  value: string;
  /** Étape suivante si cette option est choisie (prioritaire sur step.next). */
  next?: string;
  /** Définit le type de projet retenu (étape 1). */
  projectType?: string;
  /** Slug de domaine (aligné sur `expertises`). */
  domain?: string;
};

export type QuizStep = {
  id: string;
  question: string;
  help?: string;
  type: QuizFieldType;
  options?: QuizOption[];
  placeholder?: string;
  /** Étape suivante par défaut (multi/text), ou pour une option sans `next`. */
  next?: string;
  optional?: boolean;
};

/** Étape terminale (soumission). */
export const FINAL_STEP = "contact";
export const START_STEP = "start";

export const quizSteps: Record<string, QuizStep> = {
  // ─── Étape 1 : type de projet (branche le parcours) ───────────────────────
  start: {
    id: "start",
    question: "Quel est votre projet ?",
    help: "Choisissez ce qui s'en rapproche le plus.",
    type: "single",
    options: [
      {
        label: "Créer ou développer mon activité",
        value: "Business & Entrepreneuriat",
        projectType: "Business & Entrepreneuriat",
        domain: "business",
        next: "business_stage",
      },
      {
        label: "Me former ou être accompagné",
        value: "Coaching & Formation",
        projectType: "Coaching & Formation",
        domain: "coaching-formation",
        next: "formation_type",
      },
      {
        label: "Préparer un projet d'acquisition",
        value: "Acquisition & Patrimoine",
        projectType: "Acquisition & Patrimoine",
        domain: "acquisition-patrimoine",
        next: "acquisition_stage",
      },
      {
        label: "Créer un outil ou une solution numérique",
        value: "Digital & Solutions",
        projectType: "Digital & Solutions",
        domain: "digital",
        next: "digital_type",
      },
    ],
  },

  // ─── Branche BUSINESS ──────────────────────────────────────────────────────
  business_stage: {
    id: "business_stage",
    question: "Où en êtes-vous ?",
    type: "single",
    next: "budget",
    options: [
      { label: "J'ai une idée à cadrer", value: "Idée à cadrer" },
      { label: "Je lance mon activité", value: "Lancement" },
      { label: "Je veux développer une activité existante", value: "Développement" },
    ],
  },

  // ─── Branche FORMATION ─────────────────────────────────────────────────────
  formation_type: {
    id: "formation_type",
    question: "Que recherchez-vous ?",
    type: "single",
    next: "formation_audience",
    options: [
      { label: "Un coaching individuel", value: "Coaching individuel" },
      { label: "Une formation pour mon équipe", value: "Formation équipe" },
      { label: "Les deux", value: "Coaching + formation" },
    ],
  },
  formation_audience: {
    id: "formation_audience",
    question: "Combien de personnes sont concernées ?",
    type: "single",
    next: "budget",
    options: [
      { label: "Moi uniquement", value: "1 personne" },
      { label: "2 à 10 personnes", value: "2-10" },
      { label: "Plus de 10", value: "10+" },
    ],
  },

  // ─── Branche ACQUISITION ───────────────────────────────────────────────────
  acquisition_stage: {
    id: "acquisition_stage",
    question: "À quel stade de votre projet êtes-vous ?",
    type: "single",
    next: "acquisition_goal",
    options: [
      { label: "Je réfléchis encore", value: "Réflexion" },
      { label: "Je prépare activement", value: "Préparation" },
      { label: "Je suis prêt à concrétiser", value: "Concrétisation" },
    ],
  },
  acquisition_goal: {
    id: "acquisition_goal",
    question: "Quel est l'objectif principal ?",
    type: "single",
    next: "budget",
    options: [
      { label: "Résidence principale", value: "Résidence principale" },
      { label: "Investissement locatif", value: "Investissement locatif" },
      { label: "Développer mon patrimoine", value: "Patrimoine" },
    ],
  },

  // ─── Branche DIGITAL ───────────────────────────────────────────────────────
  digital_type: {
    id: "digital_type",
    question: "Quel type d'outil souhaitez-vous ?",
    type: "single",
    next: "digital_status",
    options: [
      { label: "Un site vitrine", value: "Site vitrine" },
      { label: "Une boutique en ligne", value: "E-commerce" },
      { label: "Une application / plateforme", value: "Application" },
      { label: "De l'automatisation / un outil métier", value: "Automatisation" },
    ],
  },
  digital_status: {
    id: "digital_status",
    question: "Avez-vous déjà quelque chose en place ?",
    type: "single",
    next: "budget",
    options: [
      { label: "Non, je pars de zéro", value: "Création" },
      { label: "Oui, à refondre / améliorer", value: "Refonte" },
    ],
  },

  // ─── Tronc commun : budget → échéance → description → coordonnées ───────────
  budget: {
    id: "budget",
    question: "Quel budget envisagez-vous ?",
    help: "Une fourchette indicative suffit.",
    type: "single",
    next: "timeline",
    options: [
      { label: "Moins de 1 000 €", value: "< 1 000 €" },
      { label: "1 000 – 5 000 €", value: "1 000 – 5 000 €" },
      { label: "5 000 – 15 000 €", value: "5 000 – 15 000 €" },
      { label: "Plus de 15 000 €", value: "> 15 000 €" },
      { label: "Je ne sais pas encore", value: "À définir" },
    ],
  },
  timeline: {
    id: "timeline",
    question: "Dans quel délai souhaitez-vous démarrer ?",
    type: "single",
    next: "describe",
    options: [
      { label: "Dès que possible", value: "Immédiat" },
      { label: "Sous 1 à 3 mois", value: "1-3 mois" },
      { label: "Dans plus de 3 mois", value: "3 mois+" },
      { label: "Je me renseigne", value: "Exploration" },
    ],
  },
  describe: {
    id: "describe",
    question: "Décrivez votre projet en quelques mots",
    help: "Plus vous nous en dites, mieux nous préparons notre échange.",
    type: "text",
    next: FINAL_STEP,
    placeholder: "Votre besoin, votre contexte, vos attentes…",
    optional: true,
  },
  contact: {
    id: FINAL_STEP,
    question: "Comment vous recontacter ?",
    help: "Nous revenons vers vous rapidement pour échanger sur votre projet.",
    type: "contact",
  },
};

/** Détermine l'étape suivante à partir de l'étape courante et de la réponse. */
export function nextStepId(step: QuizStep, answerValue?: string): string | null {
  if (step.id === FINAL_STEP) return null;
  if (step.type === "single" && step.options) {
    const chosen = step.options.find((o) => o.value === answerValue);
    if (chosen?.next) return chosen.next;
  }
  return step.next ?? null;
}
