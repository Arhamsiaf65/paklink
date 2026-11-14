import { isAxiosError } from "axios";

interface ApiErrorBody {
  error?: string;
  /** Per-field messages from request validation, e.g. { password: ["Too short"] }. */
  details?: Record<string, string[] | undefined>;
}

/** "Validation failed" alone says nothing; the first field's own message says what to fix. */
function firstFieldMessage(details: ApiErrorBody["details"]): string | undefined {
  if (!details || typeof details !== "object") return undefined;
  for (const messages of Object.values(details)) {
    const [message] = messages ?? [];
    if (message) return message;
  }
  return undefined;
}

/**
 * The backend reports every failure as `{ error: string, details? }` (be/src/middleware/errorHandler.ts).
 * Returns the most specific readable message, or `fallback` when the request never produced
 * a readable answer (network failure, unexpected exception).
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError<ApiErrorBody>(error)) return fallback;
  const body = error.response?.data;
  return firstFieldMessage(body?.details) ?? body?.error ?? fallback;
}
