// Text that delivery_module supplies is drawn as plain text, never as markup:
// the RLN panel's line carries the module's reason for a failed bring-up.
// Run with `nix run .#ui-tests`.
import { resolve } from "node:path";

const root = process.env.LOGOS_QT_MCP || new URL("../result-mcp", import.meta.url).pathname;
const { test, run } = await import(resolve(root, "test-framework/framework.mjs"));

async function evalOn(app, objectName, expression) {
  const match = ((await app.findByProperty("objectName", objectName)).matches ?? [])[0];
  if (!match) throw new Error(`no ${objectName}`);
  const res = await app.inspector.send("evaluate", { objectId: match.id, expression });
  if (res.error) throw new Error(res.error);
  return res.result;
}

test("plain text: the RLN state line is plain text", async (app) => {
  await app.waitFor(async () => {
    if (await evalOn(app, "rlnStateText", "visible") !== true) throw new Error("not yet");
  }, { timeout: 60000, interval: 500, description: "the RLN state line" });
  if (await evalOn(app, "rlnStateText", "textFormat === Text.PlainText") !== true)
    throw new Error("the RLN state line is not plain text");
});

run();
