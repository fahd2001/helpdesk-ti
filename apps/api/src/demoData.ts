import { DEMO_USERS, seedDemo } from "@helpdesk/core";
import { hashPassword } from "./auth";
import type { SqliteRepository } from "./sqliteRepository";

/** Mot de passe commun des comptes de démonstration (documenté dans le README). */
export const DEMO_PASSWORD = "demo1234";

/** Crée les comptes et les billets de démonstration si la base est vide. */
export async function seedIfEmpty(repo: SqliteRepository) {
  if (repo.countUsers() > 0) return false;
  const hash = hashPassword(DEMO_PASSWORD);
  for (const u of DEMO_USERS) repo.addUser(u, hash);
  await seedDemo(repo);
  return true;
}
