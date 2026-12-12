import { z } from "zod";
import { CATEGORIES, PRIORITIES, STATUSES } from "./types";
import { DomainError } from "./errors";

export const newTicketSchema = z.object({
  title: z.string().trim().min(5, "Le titre doit contenir au moins 5 caractères.").max(120),
  description: z.string().trim().min(10, "Décrivez le problème en au moins 10 caractères.").max(5000),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES).default("moyenne"),
});
export type NewTicketInput = z.input<typeof newTicketSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Le commentaire est vide.").max(5000),
  internal: z.boolean().default(false),
});
export type CommentInput = z.input<typeof commentSchema>;

export const statusSchema = z.object({ status: z.enum(STATUSES) });
export const prioritySchema = z.object({ priority: z.enum(PRIORITIES) });
export const assignSchema = z.object({ assigneeId: z.string().min(1).nullable() });

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  scope: z.enum(["tous", "mes_billets", "non_assignes", "assignes_a_moi"]).default("tous"),
});
export type ListQuery = z.input<typeof listQuerySchema>;

/** Valide une entrée ; transforme l'erreur zod en DomainError lisible. */
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues.map((i) => i.message).join(" ");
    throw new DomainError("invalid", msg);
  }
  return r.data;
}
