import { HermesApp, SubagentMonitor } from "../packages/core/src/index.ts";
const WS_URL = process.env.HERMES_WS_URL!; const TOKEN = process.env.HERMES_TOKEN!;
async function main() {
  const app = new HermesApp();
  await app.connect({ wsUrl: WS_URL, token: TOKEN });
  const { sessionId } = await app.sessions.create(undefined, { idempotencyKey: "intspike-1" });
  const mon = new SubagentMonitor(app.connection, sessionId, { onChange: (s) => {
    console.log("snapshot:", s.map(x => `${x.subagentId.slice(0,6)}=${x.status}`).join(", "));
  }});
  await app.sessions.submit(sessionId, "用 delegate_task 并行做两个慢任务：1) 从1数到50并写出 2) 从A写到Z。每个任务尽量多步。");
  // wait until at least one subagent is running
  await new Promise(r => setTimeout(r, 15000));
  const running = mon.snapshot.filter(s => s.status === "running");
  if (running.length === 0) { console.log("no running subagents yet"); }
  else {
    const target = running[0].subagentId;
    console.log("interrupting", target.slice(0,6));
    const res = await app.subagents.interrupt(sessionId, target);
    console.log("interrupt result:", JSON.stringify(res));
  }
  await new Promise(r => setTimeout(r, 20000));
  console.log("final:", mon.snapshot.map(x => `${x.subagentId.slice(0,6)}=${x.status}`).join(", "));
  mon.close(); app.close(); process.exit(0);
}
main().catch(e => { console.error("FAIL", e); process.exit(1); });
