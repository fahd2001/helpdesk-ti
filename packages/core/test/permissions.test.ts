import { describe, expect, it } from "vitest";
import { DomainError } from "../src";
import { setup, sample } from "./helpers";

const code = (p: Promise<unknown>) => p.then(() => "ok", (e: DomainError) => e.code);

describe("Droits par rôle", () => {
  it("un employé ne voit que ses propres billets", async () => {
    const { svc, employe, autreEmploye } = setup();
    await svc.createTicket(employe, sample);
    const other = await svc.createTicket(autreEmploye, sample);
    expect((await svc.listTickets(employe)).map((t) => t.requesterId)).toEqual([employe.id]);
    // « introuvable » plutôt qu'« interdit » : on ne révèle pas l'existence du billet
    expect(await code(svc.getTicket(employe, other.id))).toBe("not_found");
  });

  it("les notes internes sont cachées au demandeur", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.addComment(agent, t.id, { body: "Note pour l'équipe", internal: true });
    await svc.addComment(agent, t.id, { body: "Réponse au demandeur" });
    expect((await svc.getTicket(employe, t.id)).comments.map((c) => c.body)).toEqual(["Réponse au demandeur"]);
    expect((await svc.getTicket(agent, t.id)).comments).toHaveLength(2);
    expect(await code(svc.addComment(employe, t.id, { body: "x", internal: true }))).toBe("forbidden");
  });

  it("un agent prend un billet pour lui-même, mais ne l'assigne pas à un collègue", async () => {
    const { svc, employe, agent, agent2 } = setup();
    const t = await svc.createTicket(employe, sample);
    expect(await code(svc.assign(agent, t.id, { assigneeId: agent2.id }))).toBe("forbidden");
    expect((await svc.assign(agent, t.id, { assigneeId: agent.id })).assigneeId).toBe(agent.id);
    expect((await svc.assign(agent, t.id, { assigneeId: null })).assigneeId).toBeNull();
  });

  it("un agent ne prend pas le billet déjà assigné à un collègue", async () => {
    const { svc, employe, agent, agent2 } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.assign(agent2, t.id, { assigneeId: agent2.id });
    expect(await code(svc.assign(agent, t.id, { assigneeId: agent.id }))).toBe("forbidden");
    expect(await code(svc.assign(agent, t.id, { assigneeId: null }))).toBe("forbidden");
  });

  it("le superviseur répartit les billets entre les agents, jamais à un employé", async () => {
    const { svc, employe, autreEmploye, agent2, sup } = setup();
    const t = await svc.createTicket(employe, sample);
    expect((await svc.assign(sup, t.id, { assigneeId: agent2.id })).assigneeId).toBe(agent2.id);
    expect(await code(svc.assign(sup, t.id, { assigneeId: autreEmploye.id }))).toBe("invalid");
  });

  it("le tableau de bord est réservé au superviseur", async () => {
    const { svc, agent, sup } = setup();
    expect(await code(svc.dashboard(agent))).toBe("forbidden");
    expect(await code(svc.dashboard(sup))).toBe("ok");
  });
});
