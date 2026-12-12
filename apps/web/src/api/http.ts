import type { User } from "@helpdesk/core";
import type { ApiClient } from "./client";

const KEY = "helpdesk-session";

interface Session {
  token: string;
  user: User;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export class HttpClient implements ApiClient {
  readonly mode = "http" as const;
  private session: Session | null;

  constructor(private readonly base = "/api") {
    try {
      this.session = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    } catch {
      this.session = null;
    }
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(this.base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(this.session ? { Authorization: `Bearer ${this.session.token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && this.session) this.logout();
    if (!res.ok) throw new ApiError(res.status, data.error ?? "Le serveur ne répond pas.");
    return data as T;
  }

  currentUser() {
    return this.session?.user ?? null;
  }

  async login(email: string, password: string) {
    const s = await this.call<Session>("POST", "/auth/login", { email, password });
    this.session = s;
    sessionStorage.setItem(KEY, JSON.stringify(s));
    return s.user;
  }

  logout() {
    this.session = null;
    sessionStorage.removeItem(KEY);
  }

  listUsers = () => this.call<User[]>("GET", "/users");
  listTickets: ApiClient["listTickets"] = (q = {}) =>
    this.call("GET", "/tickets?" + new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]));
  getTicket: ApiClient["getTicket"] = (id) => this.call("GET", `/tickets/${id}`);
  createTicket: ApiClient["createTicket"] = (input) => this.call("POST", "/tickets", input);
  addComment: ApiClient["addComment"] = (id, input) => this.call("POST", `/tickets/${id}/comments`, input);
  changeStatus: ApiClient["changeStatus"] = (id, status) => this.call("PATCH", `/tickets/${id}/status`, { status });
  assign: ApiClient["assign"] = (id, assigneeId) => this.call("PATCH", `/tickets/${id}/assignee`, { assigneeId });
  changePriority: ApiClient["changePriority"] = (id, priority) => this.call("PATCH", `/tickets/${id}/priority`, { priority });
  dashboard: ApiClient["dashboard"] = () => this.call("GET", "/dashboard");
}
