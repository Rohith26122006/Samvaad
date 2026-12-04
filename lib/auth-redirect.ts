/**
 * Sanitizes a post-auth `redirect_url` query parameter so only same-origin relative
 * paths (excluding auth routes to avoid loops) are accepted.
 */
export function safeRedirectPath(
  raw: string | string[] | null | undefined,
  expectedHost?: string | null,
  fallback = "/onboarding",
): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || typeof value !== "string") return fallback;

  let path: string | null = null;
  if (value.startsWith("/") && !value.startsWith("//")) {
    path = value;
  } else {
    try {
      const url = new URL(value);
      if (expectedHost && url.host === expectedHost) {
        path = `${url.pathname}${url.search}${url.hash}`;
      }
    } catch {
      return fallback;
    }
  }

  if (!path) return fallback;
  if (path.startsWith("/sign-in") || path.startsWith("/sign-up")) return fallback;
  return path;
}
