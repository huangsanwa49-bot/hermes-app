/**
 * Chat spike: open a session, submit a prompt, and print every message.* event
 * that comes back so we can see the real streaming protocol (event shapes,
 * session_id field, dedup keys) before wiring the UI.
 *
 * Usage:
 *   HERMES_WS_URL=ws://127.0.0.1:9119/api/ws HERMES_TOKEN=<token> node spike/chat.ts
 */

import { HermesApp } from "../packages/core/src/index.ts";

const WS_URL = process.env.HERMES_WS_URL ?? "ws://127.0.0.1:9119/api/ws";
const TOKEN = process.env.HERMES_TOKEN ?? "";

async function main() {
  const app = new HermesApp({ requestIdPrefix: "chatspike" });

  // Log every message.* event raw.
  for (const type of ["message.start", "message.delta", "message.interim", "message.complete", "turn.complete", "turn.error"] as const) {
    app.connection.client.on(type, (ev) => {
      const p = ev.payload as Record<string, unknown>;
      console.log(`\n[${type}] session_id=${ev.session_id ?? "(none)"} seq=${ev.seq ?? "-"}`);
      console.log("  payload:", JSON.stringify({ text: (p?.text as string)?.slice(0, 120) ?? p?.text, rendered: (p?.rendered as string)?.slice(0, 120) ?? p?.rendered, turn_id: p?.turn_id, segment: p?.segment, offset: p?.offset, status: p?.status, error: p?.error, display_text: p?.display_text, display_kind: p?.display_kind }));
    });
  }

  await app.connect({ wsUrl: WS_URL, token: TOKEN });
  console.log("connected");

  const { sessionId, storedSessionId } = await app.sessions.create(undefined, { idempotencyKey: "chatspike-1" });
  console.log(`session: runtime=${sessionId} stored=${storedSessionId}\n`);

  await app.sessions.submit(sessionId, "用一句话介绍你自己");

  // Wait for streaming to finish (turn.complete or message.complete).
  await new Promise((resolve) => setTimeout(resolve, 30000));
  console.log("\nCHATSPIKE_DONE");
  app.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("CHATSPIKE_FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
