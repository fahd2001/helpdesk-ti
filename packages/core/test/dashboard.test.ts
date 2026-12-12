import { describe, expect, it } from "vitest";
import { DEMO_USERS, MemoryRepository, TicketService, seedDemo } from "../src";
import { setup, sample } from "./helpers";

describe("Tableau de bord du superviseur", () => {
  it("compte les billets ouverts, non assignés et la charge par agent", async () => {
    const { svc, employe, agent, sup, advance } = setup();
    const a = await svc.createTicket(employe, sample);
    await svc.createTicket(employe, { ...sample, priority: "basse" });
    await svc.assign(agent, a.id, { assigneeId: agent.id });
    advance(2);
    await svc.changeStatus(agent, a.id, { status: "resolu" });

    const d = await svc.dashboard(sup);
    expect(d.byStatus).toMatchObject({ nouveau: 1, resolu: 1 });
    expect(d.unassigned).toBe(1);
    expect(d.openByPriority.basse).toBe(1);
    expect(d.avgResolutionHours).toBe(2);
    expect(d.slaComplianceRate).toBe(1);
    expect(d.agents.find((x) => x.agentId === agent.id)).toMatchObject({ resolved: 1, open: 0 });
  });

  it("les données de démonstration couvrent tous les états SLA", async () => {
    const now = new Date("2026-03-02T09:00:00.000Z");
    const repo = new MemoryRepository({ users: DEMO_USERS });
    await seedDemo(repo, now);
    const svc = new TicketService(repo, () => now);
    const sup = DEMO_USERS.find((u) => u.role === "superviseur")!;
    const tickets = await svc.listTickets(sup);
    const states = new Set(tickets.flatMap((t) => [t.sla.response.state, t.sla.resolution.state]));
    expect(tickets).toHaveLength(9);
    for (const s of ["respecte", "a_risque", "depasse", "atteint"]) expect(states).toContain(s);
    expect(tickets.some((t) => t.sla.paused)).toBe(true);
  });
});
