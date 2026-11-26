export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

type IssueLike = { path: ReadonlyArray<PropertyKey>; message: string };

/** Version-agnostic zod error -> { field: [messages] } mapper. */
export function zodFieldErrors(error: { issues: ReadonlyArray<IssueLike> }): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

/**
 * Converts a thrown error into a friendly failure result.
 * Next.js control-flow errors (redirect / notFound) are re-thrown untouched.
 */
export function failure(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): { ok: false; error: string } {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: unknown }).digest).startsWith("NEXT_")
  ) {
    throw error;
  }
  if (error instanceof Error) {
    if (error.message === "FORBIDDEN") {
      return { ok: false, error: "You don't have permission to do that." };
    }
    if (error.message === "NOT_FOUND") {
      return { ok: false, error: "That item could not be found." };
    }
  }
  console.error(error);
  return { ok: false, error: fallback };
}
