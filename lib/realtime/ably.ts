import "server-only";
import { createHttpClient, type PubSubHttpClient, type TokenRequest } from "@ably/pubsub-server";
import { lectureChannelName } from "@/lib/realtime/types";

/**
 * SECURITY: ABLY_API_KEY never leaves the server. Clients get a TokenRequest scoped to
 * exactly one channel: `lecture:${lectureId}`.
 *   - teacher (owner of the lecture's classroom): publish + subscribe + presence
 *   - enrolled student: subscribe + presence ONLY (cannot publish captions)
 */

let rest: PubSubHttpClient | null = null;

function getAblyRest(): PubSubHttpClient {
  const key = process.env.ABLY_API_KEY;
  if (!key) throw new Error("ABLY_NOT_CONFIGURED");
  if (!rest) rest = createHttpClient({ key });
  return rest;
}

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1h; clients renew through authCallback automatically

export function buildLectureCapability(lectureId: string, isTeacher: boolean): Record<string, string[]> {
  return {
    [lectureChannelName(lectureId)]: isTeacher
      ? ["publish", "subscribe", "presence"]
      : ["subscribe", "presence"],
  };
}

export async function createLectureTokenRequest(params: {
  userId: string;
  lectureId: string;
  isTeacher: boolean;
}): Promise<TokenRequest> {
  const client = getAblyRest();
  return client.auth.createTokenRequest({
    clientId: params.userId,
    capability: JSON.stringify(buildLectureCapability(params.lectureId, params.isTeacher)),
    ttl: TOKEN_TTL_MS,
  });
}
