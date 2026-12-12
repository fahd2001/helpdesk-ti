import { DEMO_USERS, MemoryRepository, TicketService, type User } from "../src";

export const T0 = new Date("2026-03-02T09:00:00.000Z");
export const H = 3_600_000;

export function setup() {
  let now = T0;
  const repo = new MemoryRepository({ users: DEMO_USERS });
  const svc = new TicketService(repo, () => now);
  const u = (id: string): User => DEMO_USERS.find((x) => x.id === id)!;
  return {
    repo,
    svc,
    employe: u("u-emp-1"),
    autreEmploye: u("u-emp-2"),
    agent: u("u-agt-1"),
    agent2: u("u-agt-2"),
    sup: u("u-sup-1"),
    /** Avance l'horloge de n heures. */
    advance: (h: number) => (now = new Date(now.getTime() + h * H)),
  };
}

export const sample = {
  title: "Imprimante hors ligne",
  description: "L'imprimante du 2e étage n'apparaît plus sur le réseau.",
  category: "materiel" as const,
  priority: "haute" as const,
};
