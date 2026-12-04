/**
 * Protocol + core spike: drive a real Hermes gateway through @hermes-app/core
 * (HermesApp) — list assistants, open a chat with one, and read the subagent
 * roster. No backend changes.
 *
 * Usage:
 *   HERMES_WS_URL=ws://127.0.0.1:9119/api/ws \
 *   HERMES_TOKEN=<session-token> \
 *   node spike/connect.ts
 */

import { HermesApp, type ConnectionState } from "../packages/core/src/index.ts";

const WS_URL = process.env.HERMES_WS_URL ?? "ws://127.0.0.1:9119/api/ws";
const TOKEN = process.env.HERMES_TOKEN ?? "";

function log(step: string, detail: unknown) {
  console.log(`\n=== ${step} ===`);
  console.log(JSON.stringify(detail, null, 2));
}

async function main() {
  const app = new HermesApp({ requestIdPrefix: "spike" });
  app.connection.onState((s: ConnectionState) => console.log(`[state] ${s}`));

  await app.connect({ wsUrl: WS_URL, token: TOKEN });
  log("connected", { wsUrl: WS_URL });

  const assistants = await app.assistants.list();
  log(`assistants.list → ${assistants.length} assistants`, assistants);

  const sessions = await app.sessions.list(undefined, 5);
  log("sessions.list (recent 5)", sessions);

  const roster = await app.subagents.roster();
  log("subagents.roster", roster);

  if (assistants.length > 0) {
    const created = await app.sessions.create(assistants[0].name, { idempotencyKey: "spike-probe-2" });
    log(`session.create under assistant "${assistants[0].name}"`, created);
  }

  app.close();
  console.log("\nSPIKE_OK");
}

main().catch((err) => {
  console.error("\nSPIKE_FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
