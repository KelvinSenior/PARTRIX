export class DomainError extends Error {
  constructor(message: string, readonly status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = "DomainError";
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Record not found.") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403);
    this.name = "ForbiddenError";
  }
}

export class InvalidOperationError extends DomainError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 400, options);
    this.name = "InvalidOperationError";
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, 409);
    this.name = "ConflictError";
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = "Authentication required.") {
    super(message, 401);
    this.name = "UnauthorizedError";
  }
}

/** A Free-plan limit was reached. `details.code` lets the UI offer an upgrade. */
export class PlanLimitError extends DomainError {
  readonly details: Record<string, unknown>;
  constructor(message: string, details: { limit: string; max: number }) {
    super(message, 403);
    this.name = "PlanLimitError";
    this.details = { code: "PLAN_LIMIT", ...details };
  }
}
