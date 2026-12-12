import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import type { User } from "@helpdesk/core";
import type { SqliteRepository } from "./sqliteRepository";

export interface AuthConfig {
  jwtSecret: string;
  /** Durée de validité du jeton, ex. « 8h ». */
  expiresIn: string;
}

export type AuthedRequest = Request & { user: User };

export const hashPassword = (plain: string) => bcrypt.hashSync(plain, 10);

/** Vérifie l'adresse et le mot de passe ; renvoie un jeton JWT signé. */
export function login(repo: SqliteRepository, cfg: AuthConfig, email: string, password: string) {
  const found = repo.findCredentials(email);
  // Même message que l'adresse existe ou non : on ne révèle pas quels comptes existent.
  if (!found || !bcrypt.compareSync(password, found.passwordHash)) return null;
  const token = jwt.sign({ sub: found.user.id, role: found.user.role }, cfg.jwtSecret, {
    expiresIn: cfg.expiresIn as jwt.SignOptions["expiresIn"],
  });
  return { token, user: found.user };
}

/** Middleware : exige un jeton « Authorization: Bearer … » valide et charge l'utilisateur. */
export function requireAuth(repo: SqliteRepository, cfg: AuthConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Authentification requise." });
    try {
      const payload = jwt.verify(token, cfg.jwtSecret) as { sub: string };
      const user = await repo.getUser(payload.sub);
      if (!user) return res.status(401).json({ error: "Compte introuvable." });
      (req as AuthedRequest).user = user;
      next();
    } catch {
      res.status(401).json({ error: "Session expirée. Reconnectez-vous." });
    }
  };
}
