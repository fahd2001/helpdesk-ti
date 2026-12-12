import { DEMO_USERS, MemoryRepository, TicketService, seedDemo, type MemoryState, type User } from "@helpdesk/core";
import type { ApiClient, DemoControls } from "./client";

const STATE_KEY = "helpdesk-demo-state-v1";
const USER_KEY = "helpdesk-demo-user";

function load(): MemoryState | null {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) ?? "null");
  } catch {
    return null;
  }
}
function save(s: MemoryState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s));
  } catch {
    /* stockage indisponible : la démo fonctionne quand même, sans persistance */
  }
}

/**
 * Démo hors ligne : le vrai service métier tourne dans le navigateur,
 * avec un dépôt en mémoire sauvegardé dans localStorage.
 */
export class DemoClient implements ApiClient, DemoControls {
  readonly mode = "demo" as const;
  readonly demoUsers = DEMO_USERS;
  private repo!: MemoryRepository;
  private svc!: TicketService;
  private user: User | null;
  private ready: Promise<void>;

  constructor() {
    const saved = localStorage.getItem(USER_KEY);
    this.user = DEMO_USERS.find((u) => u.id === saved) ?? null;
    this.ready = this.init(load());
  }

  private async init(state: MemoryState | null) {
    // Les billets de démo sont datés par rapport à « maintenant » : après 24 h sans activité,
    // on régénère pour que le visiteur voie toujours un mélange réaliste d'états SLA.
    const last = state?.tickets.reduce((m, t) => (t.updatedAt > m ? t.updatedAt : m), "");
    if (last && Date.now() - Date.parse(last) > 24 * 3_600_000) state = null;
    this.repo = new MemoryRepository(state ?? { users: DEMO_USERS }, save);
    this.svc = new TicketService(this.repo);
    if (!state) await seedDemo(this.repo);
  }

  private async me() {
    await this.ready;
    if (!this.user) throw new Error("Choisissez un rôle pour commencer.");
    return this.user;
  }

  currentUser() {
    return this.user;
  }
  async login(email: string) {
    const u = DEMO_USERS.find((x) => x.email === email);
    if (!u) throw new Error("Compte de démonstration introuvable.");
    return this.switchUser(u.id);
  }
  switchUser(id: string) {
    const u = DEMO_USERS.find((x) => x.id === id)!;
    this.user = u;
    localStorage.setItem(USER_KEY, id);
    return u;
  }
  logout() {
    this.user = null;
    localStorage.removeItem(USER_KEY);
  }
  async reset() {
    localStorage.removeItem(STATE_KEY);
    this.ready = this.init(null);
    await this.ready;
  }

  listUsers = async () => (await this.ready, this.repo.listUsers());
  listTickets: ApiClient["listTickets"] = async (q) => this.svc.listTickets(await this.me(), q);
  getTicket: ApiClient["getTicket"] = async (id) => this.svc.getTicket(await this.me(), id);
  createTicket: ApiClient["createTicket"] = async (i) => this.svc.createTicket(await this.me(), i);
  addComment: ApiClient["addComment"] = async (id, i) => this.svc.addComment(await this.me(), id, i);
  changeStatus: ApiClient["changeStatus"] = async (id, status) => this.svc.changeStatus(await this.me(), id, { status });
  assign: ApiClient["assign"] = async (id, assigneeId) => this.svc.assign(await this.me(), id, { assigneeId });
  changePriority: ApiClient["changePriority"] = async (id, priority) =>
    this.svc.changePriority(await this.me(), id, { priority });
  dashboard: ApiClient["dashboard"] = async () => this.svc.dashboard(await this.me());
}
