export type DomainErrorCode = "not_found" | "forbidden" | "invalid" | "invalid_transition";

/** Erreur métier. L'API la traduit en code HTTP (404, 403, 400, 409). */
export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const HTTP_STATUS: Record<DomainErrorCode, number> = {
  not_found: 404,
  forbidden: 403,
  invalid: 400,
  invalid_transition: 409,
};
