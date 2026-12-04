import { HermesApp } from "../packages/core/src/index.ts";
const WS_URL = process.env.HERMES_WS_URL!; const TOKEN = process.env.HERMES_TOKEN!;
async function main() {
  const app = new HermesApp();
  await app.connect({ wsUrl: WS_URL, token: TOKEN });

  const before = await app.assistants.list();
  console.log("before:", before.map(a => a.name).join(", "));

  const created = await app.assistants.create({
    name: "app-test-reviewer",
    description: "测试助手：代码评审",
    soul: "你是一名资深代码评审，专注安全与正确性。",
  });
  console.log("created:", JSON.stringify(created));

  const after = await app.assistants.list();
  console.log("after:", after.map(a => `${a.name}(${a.description})`).join(", "));

  const soul = await app.assistants.soul("app-test-reviewer");
  console.log("soul readback:", JSON.stringify(soul.slice(0, 60)));

  app.close(); process.exit(0);
}
main().catch(e => { console.error("FAIL", e); process.exit(1); });
