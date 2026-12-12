import type { Comment, HistoryEntry, Ticket, User } from "./types";
import type { Repository, TicketFilter } from "./repository";

export interface MemoryState {
  users: User[];
  tickets: Ticket[];
  comments: Comment[];
  history: HistoryEntry[];
}

const clone = <T>(v: T): T => structuredClone(v);

/** Stockage en mémoire : tests unitaires et démo hors ligne dans le navigateur. */
export class MemoryRepository implements Repository {
  private s: MemoryState;

  constructor(initial: Partial<MemoryState> = {}, private readonly onChange?: (s: MemoryState) => void) {
    this.s = { users: [], tickets: [], comments: [], history: [], ...clone(initial) };
  }

  snapshot(): MemoryState {
    return clone(this.s);
  }

  private changed() {
    this.onChange?.(this.snapshot());
  }

  private nextId(rows: { id: number }[]) {
    return rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  }

  async getUser(id: string) {
    return clone(this.s.users.find((u) => u.id === id) ?? null);
  }
  async listUsers() {
    return clone(this.s.users);
  }

  async insertTicket(t: Omit<Ticket, "id">) {
    const row = { ...t, id: this.nextId(this.s.tickets) };
    this.s.tickets.push(clone(row));
    this.changed();
    return row;
  }
  async updateTicket(t: Ticket) {
    const i = this.s.tickets.findIndex((x) => x.id === t.id);
    if (i >= 0) this.s.tickets[i] = clone(t);
    this.changed();
  }
  async getTicket(id: number) {
    return clone(this.s.tickets.find((t) => t.id === id) ?? null);
  }
  async listTickets(f: TicketFilter = {}) {
    return clone(
      this.s.tickets
        .filter((t) => (f.requesterId === undefined || t.requesterId === f.requesterId) &&
          (f.assigneeId === undefined || t.assigneeId === f.assigneeId) &&
          (f.status === undefined || t.status === f.status))
        .sort((a, b) => b.id - a.id),
    );
  }

  async insertComment(c: Omit<Comment, "id">) {
    const row = { ...c, id: this.nextId(this.s.comments) };
    this.s.comments.push(clone(row));
    this.changed();
    return row;
  }
  async listComments(ticketId: number) {
    return clone(this.s.comments.filter((c) => c.ticketId === ticketId).sort((a, b) => a.id - b.id));
  }

  async insertHistory(h: Omit<HistoryEntry, "id">) {
    const row = { ...h, id: this.nextId(this.s.history) };
    this.s.history.push(clone(row));
    this.changed();
    return row;
  }
  async listHistory(ticketId: number) {
    return clone(this.s.history.filter((h) => h.ticketId === ticketId).sort((a, b) => a.id - b.id));
  }
}
