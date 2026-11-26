import { createClient, type PubSubClient } from "@ably/pubsub-device";

/**
 * Browser-side Ably client. It authenticates ONLY through /api/ably/token (TokenRequest),
 * so no Ably API key exists in client code. Ably renews tokens automatically via authCallback.
 */
export function createLectureAblyClient(lectureId: string): PubSubClient {
  return createClient({
    authCallback: (_tokenParams, callback) => {
      fetch("/api/ably/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId }),
        cache: "no-store",
      })
        .then(async (res) => {
          if (!res.ok) {
            const body = (await res.json().catch(() => null)) as {
              error?: { message?: string };
            } | null;
            throw new Error(body?.error?.message ?? `Realtime authorization failed (${res.status})`);
          }
          return res.json();
        })
        .then((tokenRequest) => callback(null, tokenRequest))
        .catch((err: unknown) =>
          callback(err instanceof Error ? err.message : "Realtime authorization failed", null),
        );
    },
  });
}
