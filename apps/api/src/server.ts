import { createApp } from "./app";
import { SqliteRepository } from "./sqliteRepository";
import { seedIfEmpty } from "./demoData";

const PORT = Number(process.env.PORT ?? 4000);
const DB_FILE = process.env.DB_FILE ?? "helpdesk.db";
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("JWT_SECRET manquant ou trop court (32 caractères minimum). Voir .env.example.");
  process.exit(1);
}

const repo = new SqliteRepository(DB_FILE);
if (process.env.SEED_DEMO !== "false" && (await seedIfEmpty(repo))) {
  console.log("Base vide : comptes et billets de démonstration créés.");
}

const app = createApp({
  repo,
  auth: { jwtSecret: JWT_SECRET, expiresIn: process.env.JWT_EXPIRES_IN ?? "8h" },
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  staticDir: process.env.STATIC_DIR,
});

app.listen(PORT, () => console.log(`API du helpdesk sur http://localhost:${PORT}`));
