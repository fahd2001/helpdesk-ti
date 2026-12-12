import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../src/app";
import { SqliteRepository } from "../src/sqliteRepository";
import { DEMO_PASSWORD, seedIfEmpty } from "../src/demoData";

const auth = { jwtSecret: "secret-de-test-suffisamment-long-pour-jwt", expiresIn: "1h" };
let app: Express;

beforeEach(async () => {
  const repo = new SqliteRepository(":memory:");
  await seedIfEmpty(repo);
  app = createApp({ repo, auth });
});

async function tokenFor(email: string) {
  const res = await request(app).post("/api/auth/login").send({ email, password: DEMO_PASSWORD });
  expect(res.status).toBe(200);
  return `Bearer ${res.body.token}`;
}

describe("API REST du helpdesk", () => {
  it("refuse un mauvais mot de passe avec un message neutre", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "marc@exemple.ca", password: "faux" });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/incorrect/);
  });

  it("exige un jeton sur les routes protégées", async () => {
    expect((await request(app).get("/api/tickets")).status).toBe(401);
    expect((await request(app).get("/api/tickets").set("Authorization", "Bearer faux")).status).toBe(401);
  });

  it("parcours complet : création, prise en charge, réponse, résolution, fermeture", async () => {
    const employe = await tokenFor("camille@exemple.ca");
    const agent = await tokenFor("marc@exemple.ca");

    const created = await request(app).post("/api/tickets").set("Authorization", employe).send({
      title: "Souris sans fil inutilisable",
      description: "Le curseur saute partout, même avec des piles neuves.",
      category: "materiel",
      priority: "basse",
    });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const me = await request(app).get("/api/me").set("Authorization", agent);
    await request(app).patch(`/api/tickets/${id}/assignee`).set("Authorization", agent).send({ assigneeId: me.body.id }).expect(200);
    await request(app).post(`/api/tickets/${id}/comments`).set("Authorization", agent).send({ body: "Je passe vous voir." }).expect(201);
    await request(app).patch(`/api/tickets/${id}/status`).set("Authorization", agent).send({ status: "resolu" }).expect(200);
    const closed = await request(app).patch(`/api/tickets/${id}/status`).set("Authorization", employe).send({ status: "ferme" });
    expect(closed.status).toBe(200);
    expect(closed.body.sla.response.state).toBe("atteint");

    const detail = await request(app).get(`/api/tickets/${id}`).set("Authorization", employe);
    expect(detail.body.history.map((h: { action: string }) => h.action)).toEqual(["creation", "assignation", "statut", "statut"]);
  });

  it("traduit les erreurs métier en codes HTTP précis", async () => {
    const employe = await tokenFor("camille@exemple.ca");
    const agent = await tokenFor("marc@exemple.ca");
    const invalid = await request(app).post("/api/tickets").set("Authorization", employe).send({ title: "x" });
    expect(invalid.status).toBe(400);
    expect((await request(app).get("/api/tickets/9999").set("Authorization", agent)).status).toBe(404);
    expect((await request(app).get("/api/dashboard").set("Authorization", agent)).status).toBe(403);
    const t = (await request(app).get("/api/tickets?status=ferme").set("Authorization", agent)).body[0];
    const conflict = await request(app).patch(`/api/tickets/${t.id}/status`).set("Authorization", agent).send({ status: "en_cours" });
    expect(conflict.status).toBe(409);
  });

  it("un employé ne voit jamais les billets des autres", async () => {
    const employe = await tokenFor("camille@exemple.ca");
    const list = await request(app).get("/api/tickets").set("Authorization", employe);
    const me = await request(app).get("/api/me").set("Authorization", employe);
    expect(list.body.length).toBeGreaterThan(0);
    expect(list.body.every((t: { requesterId: string }) => t.requesterId === me.body.id)).toBe(true);
  });

  it("le tableau de bord du superviseur reflète les données", async () => {
    const sup = await tokenFor("julie@exemple.ca");
    const res = await request(app).get("/api/dashboard").set("Authorization", sup);
    expect(res.status).toBe(200);
    expect(res.body.byStatus.ferme).toBe(1);
    expect(res.body.agents).toHaveLength(3);
  });
});
