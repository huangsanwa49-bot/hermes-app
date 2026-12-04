import { HermesApp } from "../packages/core/src/index.ts";
const WS_URL = process.env.HERMES_WS_URL!; const TOKEN = process.env.HERMES_TOKEN!;
async function main() {
  const app = new HermesApp();
  await app.connect({ wsUrl: WS_URL, token: TOKEN });

  // create
  await app.assistants.create({ name: "app-test-edit", description: "初始描述", soul: "初始人设" });
  console.log("created");

  // update
  await app.assistants.update("app-test-edit", { description: "改后的描述", soul: "改后的人设" });
  const list1 = await app.assistants.list();
  const a = list1.find(x => x.name === "app-test-edit");
  const soul = await app.assistants.soul("app-test-edit");
  console.log("after update:", JSON.stringify({ desc: a?.description, soul }));

  // delete (HTTP)
  await app.assistants.delete("app-test-edit");
  const list2 = await app.assistants.list();
  console.log("after delete, still exists?", list2.some(x => x.name === "app-test-edit"));

  app.close(); process.exit(0);
}
main().catch(e => { console.error("FAIL", e); process.exit(1); });
