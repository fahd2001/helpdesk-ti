import type { Comment, HistoryEntry, Status, Ticket, User } from "./types";

export interface TicketFilter {
  requesterId?: string;
  assigneeId?: string | null;
  status?: Status;
}

/**
 * Contrat de stockage. Deux implémentations :
 * - SqliteRepository (API, apps/api) ;
 * - MemoryRepository (tests et démo dans le navigateur).
 * Le service métier ne sait pas laquelle il utilise.
 */
export interface Repository {
  getUser(id: string): Promise<User | null>;
  listUsers(): Promise<User[]>;

  insertTicket(t: Omit<Ticket, "id">): Promise<Ticket>;
  updateTicket(t: Ticket): Promise<void>;
  getTicket(id: number): Promise<Ticket | null>;
  listTickets(filter?: TicketFilter): Promise<Ticket[]>;

  insertComment(c: Omit<Comment, "id">): Promise<Comment>;
  listComments(ticketId: number): Promise<Comment[]>;

  insertHistory(h: Omit<HistoryEntry, "id">): Promise<HistoryEntry>;
  listHistory(ticketId: number): Promise<HistoryEntry[]>;
}
