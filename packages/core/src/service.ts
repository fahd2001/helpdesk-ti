import type { Comment, HistoryEntry, Priority, Status, Ticket, User } from "./types";
import type { Repository, TicketFilter } from "./repository";
import { DomainError } from "./errors";
import { can } from "./permissions";
import { canTransition, roleMayTransition } from "./workflow";
import { computeSla, type SlaSnapshot } from "./sla";
import {
  assignSchema,
  commentSchema,
  listQuerySchema,
  newTicketSchema,
  parse,
  prioritySchema,
  statusSchema,
  type CommentInput,
  type ListQuery,
  type NewTicketInput,
} from "./validation";
import { buildDashboard, type Dashboard } from "./stats";

export type Clock = () => Date;

export interface TicketView extends Ticket {
  sla: SlaSnapshot;
}

export interface TicketDetail {
  ticket: TicketView;
  comments: Comment[];
  history: HistoryEntry[];
}

/**
 * Service métier : chaque méthode reçoit l'utilisateur qui agit,
 * vérifie ses droits, valide l'entrée, applique la règle et journalise.
 */
export class TicketService {
  constructor(
    private readonly repo: Repository,
    private readonly now: Clock = () => new Date(),
  ) {}

  private view(t: Ticket): TicketView {
    return { ...t, sla: computeSla(t, this.now()) };
  }

  private async load(actor: User, id: number): Promise<Ticket> {
    const t = await this.repo.getTicket(id);
    // Même réponse « introuvable » si le billet existe mais n'est pas visible :
    // on ne révèle pas l'existence des billets des autres.
    if (!t || !can.viewTicket(actor, t)) throw new DomainError("not_found", `Billet #${id} introuvable.`);
    return t;
  }

  private async log(t: Ticket, actor: User, action: HistoryEntry["action"], from: string | null, to: string | null) {
    await this.repo.insertHistory({ ticketId: t.id, actorId: actor.id, action, from, to, at: this.now().toISOString() });
  }

  async listTickets(actor: User, query: ListQuery = {}): Promise<TicketView[]> {
    const q = parse(listQuerySchema, query);
    const filter: TicketFilter = { status: q.status };
    if (!can.viewAllTickets(actor) || q.scope === "mes_billets") filter.requesterId = actor.id;
    if (q.scope === "non_assignes") filter.assigneeId = null;
    if (q.scope === "assignes_a_moi") filter.assigneeId = actor.id;
    const rows = await this.repo.listTickets(filter);
    return rows.map((t) => this.view(t));
  }

  async getTicket(actor: User, id: number): Promise<TicketDetail> {
    const t = await this.load(actor, id);
    const comments = (await this.repo.listComments(id)).filter((c) => !c.internal || can.seeInternalNotes(actor));
    const history = await this.repo.listHistory(id);
    return { ticket: this.view(t), comments, history };
  }

  async createTicket(actor: User, input: NewTicketInput): Promise<TicketView> {
    const data = parse(newTicketSchema, input);
    const now = this.now().toISOString();
    const t = await this.repo.insertTicket({
      ...data,
      status: "nouveau",
      requesterId: actor.id,
      assigneeId: null,
      createdAt: now,
      updatedAt: now,
      firstResponseAt: null,
      resolvedAt: null,
      closedAt: null,
      slaPausedAt: null,
      slaPausedMs: 0,
    });
    await this.log(t, actor, "creation", null, "nouveau");
    return this.view(t);
  }

  async addComment(actor: User, id: number, input: CommentInput): Promise<Comment> {
    const t = await this.load(actor, id);
    const data = parse(commentSchema, input);
    if (t.status === "ferme") throw new DomainError("invalid_transition", "Ce billet est fermé.");
    if (data.internal && !can.writeInternalNote(actor)) {
      throw new DomainError("forbidden", "Seuls les agents peuvent écrire une note interne.");
    }
    const now = this.now().toISOString();
    const c = await this.repo.insertComment({ ticketId: id, authorId: actor.id, ...data, createdAt: now });

    // Un commentaire public d'un agent compte comme première réponse.
    if (actor.role !== "employe" && !data.internal && !t.firstResponseAt) t.firstResponseAt = now;
    t.updatedAt = now;
    await this.repo.updateTicket(t);
    return c;
  }

  async changeStatus(actor: User, id: number, input: { status: Status }): Promise<TicketView> {
    const t = await this.load(actor, id);
    const { status: to } = parse(statusSchema, input);
    const from = t.status;
    if (!canTransition(from, to)) {
      throw new DomainError("invalid_transition", `Passage de « ${from} » à « ${to} » impossible.`);
    }
    if (!roleMayTransition(actor.role, from, to)) {
      throw new DomainError("forbidden", "Vous ne pouvez pas effectuer ce changement de statut.");
    }
    const nowDate = this.now();
    const now = nowDate.toISOString();

    // Horloge SLA : pause en entrant « en attente », reprise en sortant.
    if (to === "en_attente") t.slaPausedAt = now;
    if (from === "en_attente" && t.slaPausedAt) {
      t.slaPausedMs += nowDate.getTime() - Date.parse(t.slaPausedAt);
      t.slaPausedAt = null;
    }
    if (actor.role !== "employe" && !t.firstResponseAt) t.firstResponseAt = now;
    if (to === "resolu") t.resolvedAt = now;
    if (from === "resolu" && to === "en_cours") t.resolvedAt = null; // réouverture
    if (to === "ferme") t.closedAt = now;

    t.status = to;
    t.updatedAt = now;
    await this.repo.updateTicket(t);
    await this.log(t, actor, "statut", from, to);
    return this.view(t);
  }

  async assign(actor: User, id: number, input: { assigneeId: string | null }): Promise<TicketView> {
    const t = await this.load(actor, id);
    const { assigneeId } = parse(assignSchema, input);
    if (!can.assign(actor, assigneeId, t.assigneeId)) {
      throw new DomainError("forbidden", "Un agent peut seulement prendre un billet libre ou libérer le sien.");
    }
    if (assigneeId) {
      const target = await this.repo.getUser(assigneeId);
      if (!target || target.role === "employe") throw new DomainError("invalid", "Ce billet doit être assigné à un agent.");
    }
    const from = t.assigneeId;
    t.assigneeId = assigneeId;
    t.updatedAt = this.now().toISOString();
    await this.repo.updateTicket(t);
    await this.log(t, actor, "assignation", from, assigneeId);
    return this.view(t);
  }

  async changePriority(actor: User, id: number, input: { priority: Priority }): Promise<TicketView> {
    const t = await this.load(actor, id);
    if (!can.changePriority(actor)) throw new DomainError("forbidden", "Seuls les agents peuvent changer la priorité.");
    const { priority } = parse(prioritySchema, input);
    const from = t.priority;
    t.priority = priority; // les échéances SLA sont recalculées à partir de la création
    t.updatedAt = this.now().toISOString();
    await this.repo.updateTicket(t);
    await this.log(t, actor, "priorite", from, priority);
    return this.view(t);
  }

  async dashboard(actor: User): Promise<Dashboard> {
    if (!can.viewDashboard(actor)) throw new DomainError("forbidden", "Tableau de bord réservé aux superviseurs.");
    const [tickets, users] = await Promise.all([this.repo.listTickets(), this.repo.listUsers()]);
    return buildDashboard(tickets, users, this.now());
  }
}
