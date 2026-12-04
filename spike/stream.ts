import { HermesApp, ChatStream } from "../packages/core/src/index.ts";
const WS_URL = process.env.HERMES_WS_URL!; const TOKEN = process.env.HERMES_TOKEN!;
async function main() {
  const app = new HermesApp();
  await app.connect({ wsUrl: WS_URL, token: TOKEN });
  const { sessionId } = await app.sessions.create(undefined, { idempotencyKey: "streamspike-1" });
  let acc = "";
  const stream = new ChatStream(app.connection, sessionId, {
    onTurnStart: (t) => { acc = ""; process.stdout.write(`\n[turn ${t.turnId}] `); },
    onDelta: (chunk) => { acc += chunk; process.stdout.write(chunk); },
    onComplete: (t) => { process.stdout.write(`\n[complete] status=${t.status} textLen=${t.text.length} accLen=${acc.length} match=${t.text === acc}\n`); },
  });
  await app.sessions.submit(sessionId, "用三个词形容你自己");
  await new Promise(r => setTimeout(r, 30000));
  stream.close(); app.close(); process.exit(0);
}
main().catch(e => { console.error("FAIL", e); process.exit(1); });
