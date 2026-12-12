import type { Ticket, User } from "./types";

/** Toutes les règles d'accès au même endroit : facile à relire et à tester. */
export const can = {
  viewTicket: (u: User, t: Ticket) => u.role !== "employe" || t.requesterId === u.id,
  viewAllTickets: (u: User) => u.role !== "employe",
  comment: (u: User, t: Ticket) => can.viewTicket(u, t),
  writeInternalNote: (u: User) => u.role !== "employe",
  seeInternalNotes: (u: User) => u.role !== "employe",
  /**
   * Le superviseur répartit librement. Un agent peut seulement prendre un billet libre
   * ou libérer le sien : réassigner le billet d'un collègue revient au superviseur.
   */
  assign: (u: User, assigneeId: string | null, current: string | null) => {
    if (u.role === "superviseur") return true;
    if (u.role === "agent") {
      const take = assigneeId === u.id && (current === null || current === u.id);
      const release = assigneeId === null && current === u.id;
      return take || release;
    }
    return false;
  },
  changePriority: (u: User) => u.role !== "employe",
  viewDashboard: (u: User) => u.role === "superviseur",
};
