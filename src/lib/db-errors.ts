import { vi } from "@/i18n/vi";

export interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export interface DbErrorOverrides {
  uniqueViolation?: string;
  foreignKeyViolation?: string;
  exclusionViolation?: string;
  notFound?: string;
  fallback?: string;
}

export function mapDbError(
  error: PostgrestLikeError | null | undefined,
  overrides?: DbErrorOverrides
): string {
  if (!error) {
    return overrides?.fallback ?? vi.errors.db.unknown;
  }

  console.error("[DB_ERROR]", {
    code: error.code,
    message: error.message,
    details: error.details,
  });

  switch (error.code) {
    case "23505":
      return overrides?.uniqueViolation ?? vi.errors.db.unique;
    case "23503":
      return (
        overrides?.foreignKeyViolation ??
        vi.errors.db.foreignKey
      );
    case "23P01":
      return (
        overrides?.exclusionViolation ??
        vi.errors.db.exclusion
      );
    case "23514":
      return vi.errors.db.check;
    case "22P02":
      return vi.errors.db.invalidFormat;
    case "42501":
    case "PGRST301":
      return vi.errors.db.forbidden;
    case "PGRST116":
      return overrides?.notFound ?? vi.errors.db.notFound;
    default:
      return overrides?.fallback ?? vi.errors.db.fallback;
  }
}