import type { Priority, Status, Ticket, User } from "./types";
import { PRIORITIES, STATUSES } from "./types";
import { computeSla, isBreached } from "./sla";
import { isOpen } from "./workflow";

export interface AgentLoad {
  agentId: string;
  name: string;
  open: number;
  resolved: number;
  breached: number;
}

export interface Dashboard {
  byStatus: Record<Status, number>;
  openByPriority: Record<Priority, number>;
  unassigned: number;
  atRisk: number;
  breached: number;
  /** Part des billets résolus qui ont respecté l'échéance de résolution (0 à 1), null si aucun. */
  slaComplianceRate: number | null;
  /** Délai moyen de résolution en heures, null si aucun billet résolu. */
  avgResolutionHours: number | null;
  agents: AgentLoad[];
}

const zero = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

/** Agrégats pour le superviseur. Fonction pure : facile à tester. */
export function buildDashboard(tickets: Ticket[], users: User[], now: Date): Dashboard {
  const byStatus = zero(STATUSES);
  const openByPriority = zero(PRIORITIES);
  let unassigned = 0;
  let atRisk = 0;
  let breached = 0;
  let met = 0;
  let resolvedCount = 0;
  let resolutionMs = 0;

  const agents = new Map<string, AgentLoad>(
    users
      .filter((u) => u.role !== "employe")
      .map((u) => [u.id, { agentId: u.id, name: u.name, open: 0, resolved: 0, breached: 0 }]),
  );

  for (const t of tickets) {
    byStatus[t.status]++;
    const sla = computeSla(t, now);
    const open = isOpen(t.status);
    const load = t.assigneeId ? agents.get(t.assigneeId) : undefined;

    if (open) {
      openByPriority[t.priority]++;
      if (!t.assigneeId) unassigned++;
      if (sla.response.state === "a_risque" || sla.resolution.state === "a_risque") atRisk++;
      if (load) load.open++;
    }
    if (isBreached(sla)) {
      breached++;
      if (load) load.breached++;
    }
    if (t.resolvedAt) {
      resolvedCount++;
      resolutionMs += Date.parse(t.resolvedAt) - Date.parse(t.createdAt);
      if (sla.resolution.state === "atteint") met++;
      if (load) load.resolved++;
    }
  }

  return {
    byStatus,
    openByPriority,
    unassigned,
    atRisk,
    breached,
    slaComplianceRate: resolvedCount ? met / resolvedCount : null,
    avgResolutionHours: resolvedCount ? Math.round((resolutionMs / resolvedCount / 3_600_000) * 10) / 10 : null,
    agents: [...agents.values()].sort((a, b) => b.open - a.open),
  };
}
