import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { DomainError, HTTP_STATUS, TicketService, type Clock } from "@helpdesk/core";
import { login, requireAuth, type AuthConfig, type AuthedRequest } from "./auth";
import type { SqliteRepository } from "./sqliteRepository";

export interface AppOptions {
  repo: SqliteRepository;
  auth: AuthConfig;
  corsOrigin?: string;
  clock?: Clock;
  /** Dossier du build de l'interface, servi par la même application (déploiement en un seul conteneur). */
  staticDir?: string;
}

type Handler = (req: AuthedRequest, res: Response) => Promise<unknown>;

/** Enveloppe une route : les erreurs (métier ou non) vont au gestionnaire central. */
const route = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthedRequest, res).catch(next);

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new DomainError("invalid", "Identifiant de billet invalide.");
  return id;
};

export function createApp({ repo, auth, corsOrigin, clock, staticDir }: AppOptions) {
  const svc = new TicketService(repo, clock);
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigin ?? false }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  // Connexion : limitée pour freiner les essais de mots de passe en boucle.
  const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });
  app.post("/api/auth/login", loginLimiter, (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Adresse courriel et mot de passe requis." });
    }
    const result = login(repo, auth, email, password);
    if (!result) return res.status(401).json({ error: "Adresse courriel ou mot de passe incorrect." });
    res.json(result);
  });

  const api = express.Router();
  api.use(requireAuth(repo, auth));

  api.get("/me", route(async (req, res) => res.json(req.user)));
  api.get("/users", route(async (_req, res) => res.json(await repo.listUsers())));

  api.get("/tickets", route(async (req, res) => res.json(await svc.listTickets(req.user, req.query))));
  api.post("/tickets", route(async (req, res) => res.status(201).json(await svc.createTicket(req.user, req.body))));
  api.get("/tickets/:id", route(async (req, res) => res.json(await svc.getTicket(req.user, idParam(req)))));
  api.post("/tickets/:id/comments", route(async (req, res) =>
    res.status(201).json(await svc.addComment(req.user, idParam(req), req.body))));
  api.patch("/tickets/:id/status", route(async (req, res) => res.json(await svc.changeStatus(req.user, idParam(req), req.body))));
  api.patch("/tickets/:id/assignee", route(async (req, res) => res.json(await svc.assign(req.user, idParam(req), req.body))));
  api.patch("/tickets/:id/priority", route(async (req, res) =>
    res.json(await svc.changePriority(req.user, idParam(req), req.body))));

  api.get("/dashboard", route(async (req, res) => res.json(await svc.dashboard(req.user))));

  app.use("/api", api);
  app.use("/api", (_req, res) => res.status(404).json({ error: "Route inconnue." }));

  if (staticDir) {
    app.use(express.static(staticDir));
    app.get("*", (_req, res) => res.sendFile(path.join(staticDir, "index.html")));
  }

  // Gestionnaire d'erreurs central : erreurs métier → code HTTP précis, le reste → 500 sans détail.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) return res.status(HTTP_STATUS[err.code]).json({ error: err.message, code: err.code });
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Corps de requête JSON invalide." });
    console.error(err);
    res.status(500).json({ error: "Erreur interne du serveur." });
  });

  return app;
}
