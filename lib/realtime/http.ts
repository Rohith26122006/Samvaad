import { NextResponse } from "next/server";
import type { User } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";

/**
 * Small helpers for the Part 3 API routes.
 *
 * NOTE: API routes use getCurrentUser() (from the Part 1 contract) instead of
 * requireUser()/requireRole(), because those helpers call redirect(), which would hand
 * fetch() clients an HTML redirect instead of a JSON 401/403. The role checks are
 * done explicitly in each route.
 */

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function getApiUser(): Promise<User | null> {
  return getCurrentUser();
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/** Maps errors thrown by lib/authz.ts to JSON responses. Returns null if not an authz error. */
export function mapAuthzError(error: unknown): NextResponse | null {
  if (error instanceof Error) {
    if (error.message === "FORBIDDEN") {
      return jsonError(403, "FORBIDDEN", "You do not have access to this lecture");
    }
    if (error.message === "NOT_FOUND") {
      return jsonError(404, "NOT_FOUND", "Lecture not found");
    }
  }
  return null;
}

export function unexpectedError(scope: string, error: unknown): NextResponse {
  console.error(`[${scope}] unexpected error`, error);
  return jsonError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}
