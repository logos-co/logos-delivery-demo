// At a phone's width the page is one column that scrolls down, and nothing on
// it reaches past the view's right edge: the header with long addresses, an
// event log of long entries that keeps its room and shows the newest one from
// its name, the RLN figures, the node's configuration and,
// once a node runs, Messaging and Reliable Channels, whose calls put their
// fields under the method's name. Widened again, the calls are on one line and
// the two API panels side by side. Every test file shares one window size, so
// this narrows the view itself. Run with `nix run .#ui-tests`.
import { resolve } from "node:path";

const root = process.env.LOGOS_QT_MCP || new URL("../result-mcp", import.meta.url).pathname;
const { test, run } = await import(resolve(root, "test-framework/framework.mjs"));

// A phone's width, less nothing: the view is the app's whole area.
const PHONE = 360;
// The app's width in a 1280 px Basecamp window, beside the sidebar.
const DESKTOP = 1180;
const VIEW = "deliveryDemo";

// Evaluated in the context of the object, so the view's ids resolve.
async function evalOn(app, objectName, expression) {
  const match = ((await app.findByProperty("objectName", objectName)).matches ?? [])[0];
  if (!match) throw new Error(`no ${objectName}`);
  const res = await app.inspector.send("evaluate", { objectId: match.id, expression });
  if (res.error) throw new Error(res.error);
  return res.result;
}

// The outermost visible items whose right edge passes the view's.
const PAST_THE_EDGE = `(function () {
  var out = [];
  function walk(it, parentRight) {
    if (!it || !it.visible || it.width <= 0) return;
    var right = it.mapToItem(root, 0, 0).x + it.width;
    if (right > root.width + 1 && parentRight <= root.width + 1) {
      out.push(String(it).replace(/\\(0x.*$/, "") + (it.objectName ? " " + it.objectName : "")
               + " to " + Math.round(right));
      return;
    }
    for (var i = 0; i < it.children.length; i++)
      walk(it.children[i], right);
  }
  walk(root, 0);
  return JSON.stringify(out);
})()`;

// Laid out again after a change, then nothing past the edge.
async function nothingPastTheEdge(app, what) {
  let past = [];
  await app.waitFor(async () => {
    past = JSON.parse(await evalOn(app, VIEW, PAST_THE_EDGE));
    if (past.length) throw new Error(past.join(", "));
  }, { timeout: 5000, interval: 250, description: `${what} inside the view` });
}

async function expect(app, objectName, expression, value, what) {
  await app.waitFor(async () => {
    const got = await evalOn(app, objectName, expression);
    if (got !== value) throw new Error(`${expression} is ${got}`);
  }, { timeout: 5000, interval: 250, description: what });
}

const hex = (bytes) => Array.from({ length: bytes }, (_, i) => (i * 37 % 256).toString(16).padStart(2, "0")).join(" ");
const HASH = "0x" + "9f".repeat(32);

test("narrow width: the view opens", async (app) => {
  await app.waitFor(async () => {
    if (await evalOn(app, VIEW, "visible") !== true) throw new Error("not yet");
  }, { timeout: 60000, interval: 500, description: "the delivery demo" });
});

test("narrow width: long entries in the log and long addresses in the header", async (app) => {
  const now = Date.now() * 1e6;
  const events = [
    { eventName: "channelMessageReceived", direction: "in", channelId: "narrow-width-channel-with-a-long-id",
      senderId: "16Uiu2HAmPLe7Mzm8TsYUubgCAW1aJoeFScxrLj8ppHFivPo97bUZ", payload: hex(200), ts: now },
    { eventName: "createNode() returned", direction: "local",
      config: JSON.stringify({ mode: "Core", preset: "logos.test",
        messagingOverrides: { "entry-node": ["/ip4/127.0.0.1/tcp/60000/p2p/16Uiu2HAmPLe7Mzm8TsYUubgCAW1aJoeFScxrLj8ppHFivPo97bUZ"] } }) },
    { eventName: "messageReceived", direction: "in", topic: "/delivery-demo/1/narrow-width-check/proto",
      payload: hex(64), hash: HASH, source: "live", ts: now },
    { eventName: "messageError", direction: "out", hash: HASH, kind: "NotPropagated",
      errorText: "the message could not be relayed to any peer within the propagation window; check connectivity", ts: now },
  ];
  for (const evt of events)
    await evalOn(app, VIEW, `root.logEvent(${JSON.stringify(evt)})`);
  await expect(app, VIEW, "root.events.length >= 4", true, "the entries logged");
  await evalOn(app, "peerIdValue", `text = "16Uiu2HAmPLe7Mzm8TsYUubgCAW1aJoeFScxrLj8ppHFivPo97bUZ"`);
  await evalOn(app, "multiaddrValue",
    `text = "/ip4/192.168.100.200/tcp/60000/p2p/16Uiu2HAmPLe7Mzm8TsYUubgCAW1aJoeFScxrLj8ppHFivPo97bUZ,/ip4/10.0.0.1/tcp/60000/p2p/16Uiu2HAmPLe7Mzm8TsYUubgCAW1aJoeFScxrLj8ppHFivPo97bUZ"`);
});

test("narrow width: at a phone's width the page fits, the configuration stacked", async (app) => {
  await evalOn(app, VIEW, `root.width = ${PHONE}`);
  await nothingPastTheEdge(app, "the page");
  await expect(app, "createNodeCall", "stacked", true, "createNode's dropdowns under its name");
});

// The page scrolls on a phone, so the log has only its minimum: once a fixed
// 200 px, which left about 100 px under the title. An entry taller than the
// log used to show only its last lines.
test("narrow width: the log keeps room on a phone and shows the newest entry from its name", async (app) => {
  await evalOn(app, VIEW, `root.logEvent(${JSON.stringify({ eventName: "messageReceived", direction: "in",
    topic: "/delivery-demo/1/narrow-width-check/proto", payload: hex(200), hash: HASH, source: "live",
    ts: Date.now() * 1e6 })})`);
  await expect(app, "eventLog", "height >= page.availableHeight * 0.4 - 1", true, "the log at 40% of the visible page");
  await expect(app, VIEW, `(function () {
    var it = eventView.itemAtIndex(eventView.count - 1);
    return !!it && it.height > eventView.height;
  })()`, true, "an entry taller than the log");
  await expect(app, VIEW, `(function () {
    var it = eventView.itemAtIndex(eventView.count - 1);
    return !!it && it.y >= eventView.contentY - 1 && it.y < eventView.contentY + eventView.height;
  })()`, true, "the newest entry's name in the log");
});

test("narrow width: the advanced config and an error fit a phone", async (app) => {
  await evalOn(app, VIEW, "advancedNodeConfig.checked = true");
  await expect(app, "createNodeConfigCall", "visible && stacked", true, "the raw config under createNode");
  await nothingPastTheEdge(app, "the advanced config");
  await evalOn(app, VIEW, "advancedNodeConfig.checked = false");
  await evalOn(app, "lastErrorNotice",
    `message = "createNode failed: the preset logos.test needs an active RLN membership for this node's identity, and none resolves"`);
  await nothingPastTheEdge(app, "the error");
  await evalOn(app, "lastErrorNotice", `message = ""`);
});

test("narrow width: the RLN figures fit a phone, one to a row", async (app) => {
  await evalOn(app, VIEW, "rlnStats.visible = true");
  await expect(app, "rlnStats", "columns", 1, "one figure to a row");
  await nothingPastTheEdge(app, "the RLN figures");
  await evalOn(app, VIEW, "rlnStats.visible = false");
});

// The node-ready panels, shown without a node: starting one needs a network.
test("narrow width: Messaging and Reliable Channels fit a phone, stacked", async (app) => {
  await evalOn(app, VIEW, "configGroup.visible = false; apiPanels.visible = true");
  await expect(app, "apiPanels", "columns", 1, "the panels one above the other");
  await expect(app, "subscribeCall", "stacked", true, "subscribe's field under its name");
  await expect(app, "channelCreateCall", "stacked", true, "channelCreate's fields under its name");
  await nothingPastTheEdge(app, "the API panels");
});

test("narrow width: widened again, the panels side by side, the calls on one line", async (app) => {
  await evalOn(app, VIEW, `root.width = ${DESKTOP}`);
  await expect(app, "apiPanels", "columns", 2, "the panels side by side");
  await expect(app, "subscribeCall", "stacked", false, "subscribe on one line");
  await expect(app, "channelCreateCall", "stacked", false, "channelCreate on one line");
  await nothingPastTheEdge(app, "the API panels");
  await evalOn(app, VIEW, "configGroup.visible = true; apiPanels.visible = false");
  await expect(app, "createNodeCall", "stacked", false, "createNode on one line");
  await nothingPastTheEdge(app, "the page");
});

run();
