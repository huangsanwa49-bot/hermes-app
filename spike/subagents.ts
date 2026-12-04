import { HermesApp, SubagentMonitor } from "../packages/core/src/index.ts";
const WS_URL = process.env.HERMES_WS_URL!; const TOKEN = process.env.HERMES_TOKEN!;
async function main() {
  const app = new HermesApp();
  await app.connect({ wsUrl: WS_URL, token: TOKEN });
  const { sessionId } = await app.sessions.create(undefined, { idempotencyKey: "saspike-1" });

  const mon = new SubagentMonitor(app.connection, sessionId, {
    onChange: (subs) => {
      const line = subs.map(s => `[${s.status}] ${s.subagentId.slice(0,6)} ${s.goal.slice(0,30)} tools=${s.toolCount} tok=${s.outputTokens}`).join("\n  ");
      if (line) console.log(`\n--- monitor (${subs.length}) ---\n  ${line}`);
    },
  });

  console.log("session", sessionId, "submitting delegation prompt...");
  await app.sessions.submit(sessionId, "用 delegate_task 并行研究两个话题：1) Rust 的异步生态 2) Python 的异步生态。各 3 句话总结。");

  await new Promise(r => setTimeout(r, 90000));
  const final = mon.snapshot;
  console.log("\nFINAL SNAPSHOT:", JSON.stringify(final.map(s => ({id:s.subagentId.slice(0,6), status:s.status, goal:s.goal.slice(0,25), tools:s.toolCount, summary:s.summary?.slice(0,60)}))));
  mon.close(); app.close(); process.exit(0);
}
main().catch(e => { console.error("FAIL", e); process.exit(1); });
