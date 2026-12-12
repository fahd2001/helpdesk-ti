import Database from "better-sqlite3";
import type { Comment, HistoryEntry, Repository, Ticket, TicketFilter, User } from "@helpdesk/core";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  role          TEXT NOT NULL CHECK (role IN ('employe','agent','superviseur')),
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  title             TEXT NOT NULL,
  description       TEXT NOT NULL,
  category          TEXT NOT NULL,
  priority          TEXT NOT NULL,
  status            TEXT NOT NULL,
  requester_id      TEXT NOT NULL REFERENCES users(id),
  assignee_id       TEXT REFERENCES users(id),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  first_response_at TEXT,
  resolved_at       TEXT,
  closed_at         TEXT,
  sla_paused_at     TEXT,
  sla_paused_ms     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tickets_requester ON tickets(requester_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assignee  ON tickets(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status    ON tickets(status);
CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id  INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id  TEXT NOT NULL REFERENCES users(id),
  body       TEXT NOT NULL,
  internal   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS history (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id  TEXT NOT NULL REFERENCES users(id),
  action    TEXT NOT NULL,
  from_val  TEXT,
  to_val    TEXT,
  at        TEXT NOT NULL
);
`;

type Row = Record<string, unknown>;

const toTicket = (r: Row): Ticket => ({
  id: r.id as number,
  title: r.title as string,
  description: r.description as string,
  category: r.category as Ticket["category"],
  priority: r.priority as Ticket["priority"],
  status: r.status as Ticket["status"],
  requesterId: r.requester_id as string,
  assigneeId: (r.assignee_id as string | null) ?? null,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
  firstResponseAt: (r.first_response_at as string | null) ?? null,
  resolvedAt: (r.resolved_at as string | null) ?? null,
  closedAt: (r.closed_at as string | null) ?? null,
  slaPausedAt: (r.sla_paused_at as string | null) ?? null,
  slaPausedMs: r.sla_paused_ms as number,
});

const toComment = (r: Row): Comment => ({
  id: r.id as number,
  ticketId: r.ticket_id as number,
  authorId: r.author_id as string,
  body: r.body as string,
  internal: r.internal === 1,
  createdAt: r.created_at as string,
});

const toHistory = (r: Row): HistoryEntry => ({
  id: r.id as number,
  ticketId: r.ticket_id as number,
  actorId: r.actor_id as string,
  action: r.action as HistoryEntry["action"],
  from: (r.from_val as string | null) ?? null,
  to: (r.to_val as string | null) ?? null,
  at: r.at as string,
});

const ticketParams = (t: Omit<Ticket, "id">) => ({
  title: t.title,
  description: t.description,
  category: t.category,
  priority: t.priority,
  status: t.status,
  requester_id: t.requesterId,
  assignee_id: t.assigneeId,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
  first_response_at: t.firstResponseAt,
  resolved_at: t.resolvedAt,
  closed_at: t.closedAt,
  sla_paused_at: t.slaPausedAt,
  sla_paused_ms: t.slaPausedMs,
});

/** Implémentation SQLite du contrat Repository. Requêtes paramétrées : aucune injection SQL possible. */
export class SqliteRepository implements Repository {
  readonly db: Database.Database;

  constructor(file = ":memory:") {
    this.db = new Database(file);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.exec(SCHEMA);
  }

  // --- Utilisateurs (avec mot de passe : réservé à l'authentification) ---
  addUser(u: User, passwordHash: string) {
    this.db
      .prepare("INSERT INTO users (id, name, email, role, password_hash) VALUES (?, ?, ?, ?, ?)")
      .run(u.id, u.name, u.email.toLowerCase(), u.role, passwordHash);
  }
  findCredentials(email: string): { user: User; passwordHash: string } | null {
    const r = this.db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as Row | undefined;
    if (!r) return null;
    const { password_hash, ...u } = r;
    return { user: u as unknown as User, passwordHash: password_hash as string };
  }
  countUsers() {
    return (this.db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
  }

  async getUser(id: string) {
    return (this.db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(id) as User | undefined) ?? null;
  }
  async listUsers() {
    return this.db.prepare("SELECT id, name, email, role FROM users ORDER BY name").all() as User[];
  }

  // --- Billets ---
  async insertTicket(t: Omit<Ticket, "id">) {
    const info = this.db
      .prepare(
        `INSERT INTO tickets (title, description, category, priority, status, requester_id, assignee_id,
          created_at, updated_at, first_response_at, resolved_at, closed_at, sla_paused_at, sla_paused_ms)
         VALUES (@title, @description, @category, @priority, @status, @requester_id, @assignee_id,
          @created_at, @updated_at, @first_response_at, @resolved_at, @closed_at, @sla_paused_at, @sla_paused_ms)`,
      )
      .run(ticketParams(t));
    return { ...t, id: Number(info.lastInsertRowid) };
  }
  async updateTicket(t: Ticket) {
    this.db
      .prepare(
        `UPDATE tickets SET title=@title, description=@description, category=@category, priority=@priority,
          status=@status, assignee_id=@assignee_id, updated_at=@updated_at, first_response_at=@first_response_at,
          resolved_at=@resolved_at, closed_at=@closed_at, sla_paused_at=@sla_paused_at, sla_paused_ms=@sla_paused_ms
         WHERE id=@id`,
      )
      .run({ ...ticketParams(t), id: t.id });
  }
  async getTicket(id: number) {
    const r = this.db.prepare("SELECT * FROM tickets WHERE id = ?").get(id) as Row | undefined;
    return r ? toTicket(r) : null;
  }
  async listTickets(f: TicketFilter = {}) {
    const where: string[] = [];
    const params: Record<string, unknown> = {};
    if (f.requesterId !== undefined) (where.push("requester_id = @requesterId"), (params.requesterId = f.requesterId));
    if (f.status !== undefined) (where.push("status = @status"), (params.status = f.status));
    if (f.assigneeId === null) where.push("assignee_id IS NULL");
    else if (f.assigneeId !== undefined) (where.push("assignee_id = @assigneeId"), (params.assigneeId = f.assigneeId));
    const sql = `SELECT * FROM tickets ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC`;
    return (this.db.prepare(sql).all(params) as Row[]).map(toTicket);
  }

  // --- Commentaires et historique ---
  async insertComment(c: Omit<Comment, "id">) {
    const info = this.db
      .prepare("INSERT INTO comments (ticket_id, author_id, body, internal, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(c.ticketId, c.authorId, c.body, c.internal ? 1 : 0, c.createdAt);
    return { ...c, id: Number(info.lastInsertRowid) };
  }
  async listComments(ticketId: number) {
    return (this.db.prepare("SELECT * FROM comments WHERE ticket_id = ? ORDER BY id").all(ticketId) as Row[]).map(toComment);
  }
  async insertHistory(h: Omit<HistoryEntry, "id">) {
    const info = this.db
      .prepare("INSERT INTO history (ticket_id, actor_id, action, from_val, to_val, at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(h.ticketId, h.actorId, h.action, h.from, h.to, h.at);
    return { ...h, id: Number(info.lastInsertRowid) };
  }
  async listHistory(ticketId: number) {
    return (this.db.prepare("SELECT * FROM history WHERE ticket_id = ? ORDER BY id").all(ticketId) as Row[]).map(toHistory);
  }
}
