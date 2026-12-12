import type {
  Comment,
  CommentInput,
  Dashboard,
  ListQuery,
  NewTicketInput,
  Priority,
  Status,
  TicketDetail,
  TicketView,
  User,
} from "@helpdesk/core";

/**
 * Ce que l'interface attend du serveur. Deux implémentations :
 * - HttpClient : parle à l'API Express (apps/api) ;
 * - DemoClient : exécute le même cœur métier dans le navigateur (GitHub Pages).
 */
export interface ApiClient {
  readonly mode: "http" | "demo";
  currentUser(): User | null;
  login(email: string, password: string): Promise<User>;
  logout(): void;

  listUsers(): Promise<User[]>;
  listTickets(q?: ListQuery): Promise<TicketView[]>;
  getTicket(id: number): Promise<TicketDetail>;
  createTicket(input: NewTicketInput): Promise<TicketView>;
  addComment(id: number, input: CommentInput): Promise<Comment>;
  changeStatus(id: number, status: Status): Promise<TicketView>;
  assign(id: number, assigneeId: string | null): Promise<TicketView>;
  changePriority(id: number, priority: Priority): Promise<TicketView>;
  dashboard(): Promise<Dashboard>;
}

/** Fonctions propres à la démo : changer de rôle sans mot de passe, tout réinitialiser. */
export interface DemoControls {
  demoUsers: User[];
  switchUser(id: string): User;
  reset(): Promise<void>;
}
