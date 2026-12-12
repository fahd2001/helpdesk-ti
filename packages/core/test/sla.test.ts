import { describe, expect, it } from "vitest";
import { setup, sample } from "./helpers";

describe("Délais de service (SLA)", () => {
  it("fixe les échéances selon la priorité (haute : réponse 4 h, résolution 24 h)", async () => {
    const { svc, employe } = setup();
    const t = await svc.createTicket(employe, sample);
    expect(t.sla.response.dueAt).toBe("2026-03-02T13:00:00.000Z");
    expect(t.sla.resolution.dueAt).toBe("2026-03-03T09:00:00.000Z");
    expect(t.sla.response.state).toBe("respecte");
  });

  it("passe « à risque » sous 25 % du délai restant, puis « dépassé »", async () => {
    const { svc, employe, advance } = setup();
    const t = await svc.createTicket(employe, sample);
    advance(3.5); // 30 min restantes sur 4 h
    expect((await svc.getTicket(employe, t.id)).ticket.sla.response.state).toBe("a_risque");
    advance(1);
    expect((await svc.getTicket(employe, t.id)).ticket.sla.response.state).toBe("depasse");
  });

  it("la première réponse d'un agent arrête l'horloge de réponse", async () => {
    const { svc, employe, agent, advance } = setup();
    const t = await svc.createTicket(employe, sample);
    advance(1);
    await svc.addComment(agent, t.id, { body: "Je regarde ça." });
    advance(10);
    const { ticket } = await svc.getTicket(agent, t.id);
    expect(ticket.sla.response.state).toBe("atteint");
  });

  it("une note interne ne compte pas comme réponse au demandeur", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.addComment(agent, t.id, { body: "Piste : pilote réseau.", internal: true });
    expect((await svc.getTicket(agent, t.id)).ticket.firstResponseAt).toBeNull();
  });

  it("le statut « en attente » met en pause l'échéance de résolution", async () => {
    const { svc, employe, agent, advance } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.changeStatus(agent, t.id, { status: "en_cours" });
    advance(2);
    await svc.changeStatus(agent, t.id, { status: "en_attente" });
    advance(30); // le demandeur met 30 h à répondre
    await svc.changeStatus(agent, t.id, { status: "en_cours" });
    const { ticket } = await svc.getTicket(agent, t.id);
    expect(ticket.slaPausedMs).toBe(30 * 3_600_000);
    expect(ticket.sla.resolution.dueAt).toBe("2026-03-04T15:00:00.000Z"); // 24 h + 30 h
    expect(ticket.sla.resolution.state).toBe("respecte");
  });

  it("changer la priorité recalcule les échéances", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    const after = await svc.changePriority(agent, t.id, { priority: "critique" });
    expect(after.sla.resolution.dueAt).toBe("2026-03-02T13:00:00.000Z"); // 4 h
  });

  it("une résolution en retard est marquée « manquée »", async () => {
    const { svc, employe, agent, advance } = setup();
    const t = await svc.createTicket(employe, { ...sample, priority: "critique" });
    advance(6);
    const done = await svc.changeStatus(agent, t.id, { status: "resolu" });
    expect(done.sla.resolution.state).toBe("manque");
  });
});
