/**
 * ChatStream — accumulate one session's streamed reply into clean callbacks.
 *
 * The gateway streams a turn as `message.start` → repeated `message.delta`
 * (chunks keyed by turn_id/segment/offset) → `message.complete`. Events carry
 * the RUNTIME session id (the short id `session.create` returns) on the
 * envelope. This class filters to one session, dedupes replayed chunks, and
 * concatenates text so the UI just appends.
 */

import type { GatewayConnection } from "./connection.ts";

export interface TurnStart {
  turnId: string | null;
  displayText: string | null;
}

export interface TurnComplete {
  text: string;
  status: string | null;
  error: string | null;
  usage: unknown;
}

export interface ChatStreamCallbacks {
  onTurnStart?(t: TurnStart): void;
  /** One streamed chunk (already deduped, never empty). */
  onDelta?(chunk: string, t: { turnId: string | null }): void;
  onComplete?(t: TurnComplete): void;
}

export class ChatStream {
  private readonly conn: GatewayConnection;
  private readonly sessionId: string;
  private readonly cb: ChatStreamCallbacks;
  private unsubs: Array<() => void> = [];
  private seen = new Set<string>();
  private currentTurn: string | null = null;
  private buffered = "";

  constructor(conn: GatewayConnection, sessionId: string, cb: ChatStreamCallbacks) {
    this.conn = conn;
    this.sessionId = sessionId;
    this.cb = cb;
    this.subscribe();
  }

  private subscribe(): void {
    this.unsubs.push(
      this.conn.on("message.start", (ev) => {
        if (ev.session_id !== this.sessionId) return;
        const p = ev.payload;
        if (!p) return;
        this.currentTurn = p.turn_id ?? null;
        this.buffered = "";
        this.cb.onTurnStart?.({ turnId: this.currentTurn, displayText: p.display_text ?? null });
      }),
    );

    this.unsubs.push(
      this.conn.on("message.delta", (ev) => {
        if (ev.session_id !== this.sessionId) return;
        const p = ev.payload;
        if (!p) return;
        const chunk = p.text;
        if (typeof chunk !== "string" || chunk.length === 0) return;
        // Dedup replayed chunks: same turn + segment + offset has been applied.
        const key = `${p.turn_id ?? ""}:${p.segment ?? 0}:${p.offset ?? 0}`;
        if (this.seen.has(key)) return;
        this.seen.add(key);
        this.buffered += chunk;
        this.cb.onDelta?.(chunk, { turnId: p.turn_id ?? null });
      }),
    );

    this.unsubs.push(
      this.conn.on("message.complete", (ev) => {
        if (ev.session_id !== this.sessionId) return;
        const p = ev.payload;
        if (!p) return;
        const text = typeof p.text === "string" ? p.text : this.buffered;
        this.cb.onComplete?.({
          text,
          status: p.status ?? null,
          error: p.error ?? null,
          usage: p.usage ?? null,
        });
      }),
    );
  }

  /** Detach all listeners. */
  close(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
  }
}
