/**
 * Sessions API — "chat with an assistant". A chat is a gateway session; to
 * talk to a specific assistant the session is created under that assistant's
 * profile, then `prompt.submit` drives turns. Streamed replies arrive as
 * gateway events (message.delta / turn.complete), not as the request result.
 */

import type { GatewayConnection } from "./connection.ts";
import type { SessionSummary } from "./types.ts";

interface SessionRowLike {
  id: string;
  title?: string;
  updated_at?: number;
  model?: string | null;
  profile_name?: string;
}

export class SessionsApi {
  private readonly conn: GatewayConnection;

  constructor(conn: GatewayConnection) {
    this.conn = conn;
  }

  /** Recent sessions, optionally scoped to one assistant's profile. */
  async list(assistant?: string, limit = 30): Promise<SessionSummary[]> {
    const res = await this.conn.request<{ sessions: SessionRowLike[] }>("session.list", {
      profile: assistant ?? null,
      limit,
    });
    return (res.sessions ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      updatedAt: s.updated_at,
      model: s.model ?? null,
      profileName: s.profile_name,
    }));
  }

  /** Open a new chat with an assistant (creates a session under its profile). */
  async create(
    assistant?: string,
    opts: { model?: string; provider?: string; idempotencyKey?: string } = {},
  ): Promise<{ sessionId: string; storedSessionId: string }> {
    const res = await this.conn.request<{ session_id: string; stored_session_id: string }>(
      "session.create",
      {
        profile: assistant ?? null,
        model: opts.model ?? null,
        provider: opts.provider ?? null,
        idempotency_key: opts.idempotencyKey ?? null,
      },
    );
    return { sessionId: res.session_id, storedSessionId: res.stored_session_id };
  }

  /** Send a message in a session. Reply streams via events. */
  async submit(sessionId: string, text: string, assistant?: string): Promise<void> {
    await this.conn.request("prompt.submit", {
      session_id: sessionId,
      profile: assistant ?? null,
      text,
    });
  }
}
