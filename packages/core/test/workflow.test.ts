import { describe, expect, it } from "vitest";
import { DomainError } from "../src";
import { setup, sample } from "./helpers";

const code = (p: Promise<unknown>) => p.then(() => "ok", (e: DomainError) => e.code);

describe("Cycle de vie d'un billet", () => {
  it("refuse les transitions absentes de la machine à états", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    expect(await code(svc.changeStatus(agent, t.id, { status: "ferme" }))).toBe("invalid_transition");
  });

  it("un employé peut fermer ou rouvrir son billet résolu, rien d'autre", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    expect(await code(svc.changeStatus(employe, t.id, { status: "en_cours" }))).toBe("forbidden");
    await svc.changeStatus(agent, t.id, { status: "resolu" });
    const reopened = await svc.changeStatus(employe, t.id, { status: "en_cours" });
    expect(reopened.resolvedAt).toBeNull();
    await svc.changeStatus(agent, t.id, { status: "resolu" });
    const closed = await svc.changeStatus(employe, t.id, { status: "ferme" });
    expect(closed.closedAt).not.toBeNull();
  });

  it("on ne commente plus un billet fermé", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.changeStatus(agent, t.id, { status: "resolu" });
    await svc.changeStatus(agent, t.id, { status: "ferme" });
    expect(await code(svc.addComment(employe, t.id, { body: "Merci !" }))).toBe("invalid_transition");
  });

  it("journalise chaque changement dans l'historique", async () => {
    const { svc, employe, agent } = setup();
    const t = await svc.createTicket(employe, sample);
    await svc.assign(agent, t.id, { assigneeId: agent.id });
    await svc.changeStatus(agent, t.id, { status: "en_cours" });
    const { history } = await svc.getTicket(agent, t.id);
    expect(history.map((h) => h.action)).toEqual(["creation", "assignation", "statut"]);
    expect(history[2]).toMatchObject({ from: "nouveau", to: "en_cours", actorId: agent.id });
  });

  it("valide les entrées avec des messages lisibles", async () => {
    const { svc, employe } = setup();
    await expect(svc.createTicket(employe, { ...sample, title: "Bug" })).rejects.toThrow(/au moins 5 caractères/);
  });
});
