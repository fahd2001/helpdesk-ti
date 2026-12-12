import type { Priority, Ticket } from "./types";

const HOUR = 3_600_000;

/**
 * Délais de service (SLA) par priorité, en heures calendaires.
 * - réponse : temps maximal avant la première réponse d'un agent ;
 * - résolution : temps maximal avant que le billet soit résolu.
 */
export const SLA_POLICY: Record<Priority, { responseH: number; resolutionH: number }> = {
  critique: { responseH: 1, resolutionH: 4 },
  haute: { responseH: 4, resolutionH: 24 },
  moyenne: { responseH: 8, resolutionH: 72 },
  basse: { responseH: 24, resolutionH: 120 },
};

/** Part du délai restante sous laquelle un billet est « à risque ». */
export const AT_RISK_THRESHOLD = 0.25;

export type SlaState = "respecte" | "a_risque" | "depasse" | "atteint" | "manque";

export interface SlaClock {
  dueAt: string;
  state: SlaState;
  /** Millisecondes restantes (négatif si dépassé). Null quand l'objectif est clos. */
  remainingMs: number | null;
  /** Part du délai déjà écoulée, de 0 à 1 (plafonnée). */
  elapsedRatio: number;
}

export interface SlaSnapshot {
  paused: boolean;
  response: SlaClock;
  resolution: SlaClock;
}

/** Durée totale de pause, y compris la pause en cours. */
export function pausedMs(t: Ticket, now: Date): number {
  const running = t.slaPausedAt ? now.getTime() - Date.parse(t.slaPausedAt) : 0;
  return t.slaPausedMs + Math.max(0, running);
}

function clock(createdMs: number, targetH: number, pause: number, doneAt: string | null, now: Date): SlaClock {
  const budget = targetH * HOUR;
  const dueMs = createdMs + budget + pause;
  const dueAt = new Date(dueMs).toISOString();

  if (doneAt) {
    const met = Date.parse(doneAt) <= dueMs;
    return { dueAt, state: met ? "atteint" : "manque", remainingMs: null, elapsedRatio: 1 };
  }
  const remaining = dueMs - now.getTime();
  const elapsedRatio = Math.min(1, Math.max(0, 1 - remaining / budget));
  let state: SlaState = "respecte";
  if (remaining < 0) state = "depasse";
  else if (remaining < budget * AT_RISK_THRESHOLD) state = "a_risque";
  return { dueAt, state, remainingMs: remaining, elapsedRatio };
}

/**
 * Calcule l'état des deux horloges SLA d'un billet à un instant donné.
 * La pause (statut « en attente » du demandeur) repousse l'échéance de résolution ;
 * l'échéance de réponse n'est pas mise en pause : un billet doit être pris en charge vite.
 */
export function computeSla(t: Ticket, now: Date): SlaSnapshot {
  const policy = SLA_POLICY[t.priority];
  const created = Date.parse(t.createdAt);
  return {
    paused: t.slaPausedAt !== null,
    response: clock(created, policy.responseH, 0, t.firstResponseAt, now),
    resolution: clock(created, policy.resolutionH, pausedMs(t, now), t.resolvedAt, now),
  };
}

/** Vrai si l'une des deux échéances est dépassée ou a été manquée. */
export function isBreached(s: SlaSnapshot): boolean {
  const bad = (c: SlaClock) => c.state === "depasse" || c.state === "manque";
  return bad(s.response) || bad(s.resolution);
}
