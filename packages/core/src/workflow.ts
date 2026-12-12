import type { Role, Status } from "./types";

/**
 * Machine à états du billet. Toute transition absente de ce tableau est refusée.
 *
 *   nouveau ──► en_cours ◄──► en_attente
 *      │           │              │
 *      └─────────► resolu ◄───────┘
 *                   │  ▲
 *                   ▼  └── réouverture (en_cours)
 *                 ferme
 */
export const TRANSITIONS: Record<Status, readonly Status[]> = {
  nouveau: ["en_cours", "en_attente", "resolu"],
  en_cours: ["en_attente", "resolu"],
  en_attente: ["en_cours", "resolu"],
  resolu: ["ferme", "en_cours"],
  ferme: [],
};

export function canTransition(from: Status, to: Status): boolean {
  return TRANSITIONS[from].includes(to);
}

/**
 * Un employé ne peut agir que sur un billet résolu qu'il a ouvert :
 * le fermer (il confirme la solution) ou le rouvrir (le problème persiste).
 */
export function roleMayTransition(role: Role, from: Status, to: Status): boolean {
  if (role === "employe") return from === "resolu" && (to === "ferme" || to === "en_cours");
  return true;
}

export const OPEN_STATUSES: readonly Status[] = ["nouveau", "en_cours", "en_attente"];
export const isOpen = (s: Status) => OPEN_STATUSES.includes(s);
