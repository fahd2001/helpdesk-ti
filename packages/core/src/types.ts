export const ROLES = ["employe", "agent", "superviseur"] as const;
export type Role = (typeof ROLES)[number];

export const PRIORITIES = ["basse", "moyenne", "haute", "critique"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ["nouveau", "en_cours", "en_attente", "resolu", "ferme"] as const;
export type Status = (typeof STATUSES)[number];

export const CATEGORIES = ["materiel", "logiciel", "reseau", "acces"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Ticket {
  id: number;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: Status;
  requesterId: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Première réponse d'un agent : prise en charge ou commentaire public. */
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  /** Début de la pause SLA en cours (statut « en attente »), sinon null. */
  slaPausedAt: string | null;
  /** Durée cumulée des pauses SLA terminées, en millisecondes. */
  slaPausedMs: number;
}

export interface Comment {
  id: number;
  ticketId: number;
  authorId: string;
  body: string;
  /** Note interne : visible par les agents et superviseurs seulement. */
  internal: boolean;
  createdAt: string;
}

export type HistoryAction = "creation" | "statut" | "assignation" | "priorite";

export interface HistoryEntry {
  id: number;
  ticketId: number;
  actorId: string;
  action: HistoryAction;
  from: string | null;
  to: string | null;
  at: string;
}

export const LABELS = {
  role: { employe: "Employé", agent: "Agent de soutien", superviseur: "Superviseur" },
  priority: { basse: "Basse", moyenne: "Moyenne", haute: "Haute", critique: "Critique" },
  status: {
    nouveau: "Nouveau",
    en_cours: "En cours",
    en_attente: "En attente",
    resolu: "Résolu",
    ferme: "Fermé",
  },
  category: { materiel: "Matériel", logiciel: "Logiciel", reseau: "Réseau", acces: "Accès et comptes" },
} as const;
