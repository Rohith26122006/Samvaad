import "server-only";

/**
 * SECURITY: This module is the ONLY place the permanent DEEPGRAM_API_KEY is read.
 * It is server-only (build fails if imported from a client component). Browsers only ever
 * receive the ~60s temporary access token minted here.
 */

const GRANT_URL = "https://api.deepgram.com/v1/auth/grant";
export const DEEPGRAM_TOKEN_TTL_SECONDS = 60;

export class DeepgramTokenError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DeepgramTokenError";
    this.status = status;
  }
}

export interface DeepgramTemporaryToken {
  accessToken: string;
  expiresIn: number;
}

export async function mintDeepgramToken(): Promise<DeepgramTemporaryToken> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    console.error("[deepgram] DEEPGRAM_API_KEY is not set");
    throw new DeepgramTokenError("Speech service is not configured", 500);
  }

  let res: Response;
  try {
    res = await fetch(GRANT_URL, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl_seconds: DEEPGRAM_TOKEN_TTL_SECONDS }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    console.error("[deepgram] grant request failed", error);
    throw new DeepgramTokenError("Could not reach the speech service", 502);
  }

  if (!res.ok) {
    console.error("[deepgram] grant rejected with status", res.status);
    throw new DeepgramTokenError("Speech service rejected the token request", 502);
  }

  const data = (await res.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;

  if (!data?.access_token) {
    throw new DeepgramTokenError("Speech service returned an invalid token response", 502);
  }

  return {
    accessToken: data.access_token,
    expiresIn: typeof data.expires_in === "number" ? data.expires_in : DEEPGRAM_TOKEN_TTL_SECONDS,
  };
}
