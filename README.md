# logos-delivery-demo

[![CI](https://github.com/logos-co/logos-delivery-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/logos-co/logos-delivery-demo/actions/workflows/ci.yml)

A small `ui_qml` module that demonstrates **how an application uses [`logos-delivery-module`](https://github.com/logos-co/logos-delivery-module)** to send and receive messages on the Logos messaging network.

This repo is the runnable companion to the journey doc [**Use the Logos Delivery module API from an app**](https://github.com/logos-co/logos-docs/blob/main/docs/messaging/journeys/use-the-logos-delivery-module-api-from-an-app.md) — every code path in the doc is exercised here, and every interactive control has an info button explaining which `delivery_module` API call it triggers.

Pinned to `logos-delivery-module` [**`v0.4.0`**](https://github.com/logos-co/logos-delivery-module/tree/v0.4.0).

![Screenshot of the demo running on logos.dev](docs/screenshot.png)

## What it shows

- Declaring `delivery_module` as a Logos module dependency (in `metadata.json` and `flake.nix`)
- Reaching `delivery_module` through the typed `modules()` accessor of `LogosModuleContext`, armed in `onContextReady()` — the `LogosAPI*`/`initLogos` plumbing is generated, not hand-written
- Bootstrapping the node from the UI with `createNode(...)` and `start()`, with `LogosResult` checks — the fleet (`logos.test` / `logos.dev`, defaulting to `logos.test`), node mode (`Core` / `Edge`) and sender anonymity level (`None` / `Preferred` / `Required`) are picked from dropdowns
- An **advanced** toggle that swaps those dropdowns for the raw `createNode` config, so the parts the dropdowns don't reach are still reachable — `entry-node` to peer with a local node instead of a fleet, `cluster-id`, ports, or a lower `entryLayer`. The config passes through to logos-delivery verbatim; the demo only checks it is well-formed JSON
- Following RLN bring-up with `rlnState()` and `rlnStateChanged` — the preset given to `createNode` decides whether RLN is on and which deployment it uses, so there is nothing to configure
- Reading the node's fixed attributes through `getNodeInfo` — `PeerId`, `Multiaddrs` and the `logos-delivery` library `Version`. They are constant for the life of the node, so they are read once (when the view opens and on `nodeStarted`) rather than polled
- Surfacing `connectionStateChanged` as a live status badge
- The **Reliable Channels API**: `channelCreate(channelId, contentTopic, senderId)` / `channelExists` / `channelSend` / `channelClose`, with the `channelMessageReceived` / `channelMessageSent` / `channelMessageError` events surfaced in the event log
- A **global event log** that renders every observed event verbatim — `messageReceived`, `messageSent`, `messagePropagated`, `messageError`, `channelMessageReceived`, `channelMessageSent`, `channelMessageError`, plus the local return values of every playground call — colour-coded by event kind, with every field selectable so you can copy hashes, topics, payloads, request ids
- A **method-call playground** at the bottom: one card per public `delivery_module` API call, rendered as `methodName(arg…)` with a `Call` button — every interaction is reflected as a row in the event log above. It follows the node's two phases: while there is no node it shows the **RLN** and **Configuration** panels, and once the node is up it swaps Configuration for the API panels — **Messaging** (`subscribe`, `unsubscribe`, `send`) and **Reliable Channels** (`channelCreate`, `channelExists`, `channelSend`, `channelClose`) side by side, or one above the other where the window is narrow. The **RLN** panel sits above them across both phases: it shows RLN's bring-up state until RLN is `Ready`, then the membership state and epoch budget live. `createNode`'s three arguments are fixed-choice enums picked from dropdowns, unless **Advanced config** in the Configuration panel's title bar swaps them for the raw config; message payloads are raw **bytes**: a global **Payload format** dropdown in the header switches between **HEX** and **UTF-8** for both payload entry and how payloads render in the event log (switching re-renders payloads already logged)
- An info `i` button next to every interactive element that opens an explanation of the exact `delivery_module` call behind it — the demo doubles as live API documentation. It opens on a click or a tap, so it reads on a phone too
- Using **[`Logos.Theme`](https://github.com/logos-co/logos-design-system), `Logos.Controls` and `Logos.Layouts`** for tokens, colors, themed components and layouts — no hard-coded styling in the demo. The page fits a phone's width: it scrolls down instead of squeezing the event log, and each call's fields go under the method's name where they don't fit beside it

## Build & run

Prerequisites: Nix with flakes enabled. macOS (aarch64/x86_64) or Linux (aarch64/x86_64).

```bash
# Build the module
nix build

# Preview the UI standalone (uses logos-standalone-app, bundled with logos-module-builder)
nix run

# Package as an installable .lgx
nix build .#lgx
# → ./result/logos-delivery_demo-module.lgx
```

Install the `.lgx` into a Logos host (e.g. `logos-basecamp` or `logoscore`):

```bash
lgpm install ./result/logos-delivery_demo-module.lgx --to ./modules
```

The host also needs `delivery_module` and the RLN chain it requires — `rln_module`, `rln_lez_module` and `membership_allocation_client_module` — or `delivery_module` does not load. `delivery_module`'s flake exports all four at the revisions it pins (`nix run` bundles them already):

```bash
for pkg in lgx rln_module-lgx rln_lez_module-lgx membership_allocation_client_module-lgx; do
  nix build "github:logos-co/logos-delivery-module/v0.4.0#$pkg" -o "dep-$pkg"
  lgpm install ./dep-$pkg/*.lgx --to ./modules
done
```

## Repository layout

```
logos-delivery-demo/
├── flake.nix                            # pins delivery_module
├── metadata.json                        # type: ui_qml, interface: universal, deps: [delivery_module, rln_module]
├── CMakeLists.txt
└── src/
    ├── delivery_demo.rep                # Qt Remote Objects contract (the view contract)
    ├── DeliveryDemoBackend.h            # C++ backend (runs as the core module delivery_demo_backend)
    ├── DeliveryDemoBackend.cpp          # wires delivery_module events → QML, exposes slots
    └── qml/
        └── Main.qml                     # the UI
```

The plugin glue is **generated** at build time (`"backend": "module"` + the `codegen`
block in `metadata.json`), so it is not in the tree: `logos-view-generator --backend
ui-module` emits it into `generated_code/`. What stays hand-written is the `.rep` and
the backend, which derives `DeliveryDemoSimpleSource` (from the `.rep`) plus
`LogosModuleContext` (for `modules()` and `onContextReady()`).

The C++ backend runs as the core module `delivery_demo_backend`; the QML view runs in the host application. They communicate over Qt Remote Objects (auto-generated from `delivery_demo.rep`).

## Network

The node is **not** started automatically. On start-up the playground shows only the **Configuration** panel. Use its `createNode` row to create and start the node against a chosen network: pick the preset — **`logos.test`** (Logos Test Network, the default) or **`logos.dev`** (Logos Dev Network) — the node **mode** — `Core` (full relay node) or `Edge` (light node) — and the sender **anonymity level** — `None` (send directly), `Preferred` or `Required`, where anything above `None` mounts mix and routes sends over it; when mix is unusable, `Preferred` sends directly and `Required` fails the send. Once the node is ready the Configuration panel gives way to the Messaging and Reliable Channels panels. `createNode` can be called once per session; to switch fleet/mode, restart the app.

### RLN

RLN has no method to call: the `preset` given to `createNode` selects the registry, the application identifier and the epoch size together, since every node of a deployment must agree on all three. **`logos.test`** runs with RLN on; **`logos.dev`** runs with it off. A deployment of your own supplies its table through `delivery_module`'s `LOGOS_DELIVERY_RLN_PRESETS` file.

`delivery_module` requires `rln_module`, `rln_lez_module` and `membership_allocation_client_module` installed even with RLN off, or it does not load. With RLN on, the node also needs an active membership, or it fails at `start`. Registration happens out of band, in the RLN membership UI — never through this demo.

#### The RLN panel

The panel follows `rlnState` — `Disabled`, `Initializing`, `Ready` or `Failed`. Once RLN is `Ready` it reads the node's registry, identifier and epoch size back from `rlnState` and gives way to the live figures, which stay for the rest of the session. The figures come from `rln_module` directly — the demo declares it as a dependency of its own, alongside `delivery_module`, so it gets a generated client for it:

- **Membership** — `get_membership_state(registryId, rlnIdentifier)`, re-read every 10 s and immediately on the module's `membership_state_changed` push. `active` and `grace_period` can generate proofs; `pending` is a submitted registration still confirming; `unknown` means nothing resolves for the scope and `createNode` will fail at start.
- **Messages left this epoch** — `get_epoch_quota(registryId, rlnIdentifier, timestamp)`, polled every 2 s and again on every proof the node generates. This is the budget still unspent over the membership's rate limit. The read is purely local and advisory: `generate_proof` remains the allocation authority, so a send can still fail `budget_exhausted` if the budget went between the read and the proof. A rate limit of `0` always means no usable membership rather than an exhausted budget.
- **Epoch** — `floor(timestamp / epochSizeSec)`, the index encoded into every proof's external nullifier, with a countdown to the next boundary computed locally from the same wall clock. The budget resets when it wraps.
- **Proofs / validations** — counted from `delivery_module`'s `dispatchRlnGenerateProofRequestEvent` and `dispatchRlnValidateProofRequestEvent`: one proof per outbound message, one validation per inbound one. Both also land in the event log. The delivery library asks an external RLN module for every RLN operation, and these events keep firing even though the module's in-process bridge is what answers them.

### Talking to a local node instead of a fleet

Both presets bootstrap off Status-hosted entry nodes. To peer two nodes directly — two demo instances on one machine, or a node you are running yourself — turn on **Advanced config** in the Configuration panel's title bar and give `createNode` the config yourself:

```json
{
  "mode": "Core",
  "preset": "logos.test",
  "messagingOverrides": { "entry-node": ["/ip4/127.0.0.1/tcp/60000/p2p/16Uiu2..."] }
}
```

Take that address from the other node's **Multiaddr** in the header. `preset` still supplies the cluster id and sharding; `entry-node` replaces only who it dials to bootstrap. `messagingOverrides` keys are the messaging conf's serialized names (`entry-node`, `cluster-id`, `tcp-port`, `discv5-udp-port`), plus `anonymityLevel`.

### Sharing the node with other modules

`delivery_module` is a singleton per Logos Core instance, and so is its node. The demo never assumes it created that node: it checks the node is running (`getNodeInfo("IsRunning")`) and reads its attributes and connection status (`getConnectionStatus()`) when the view opens and on the `nodeStarted` event, clears them on `nodeStopped`, reads the RLN state (`rlnState()`) when the view opens, and takes everything else from the module's events. So when another module (e.g. the chat module) creates the node, the demo shows it like any other — peer id, version, connection status, RLN state and budget, live events — and `createNode` is disabled because the node already exists; the fleet/mode chosen by that module apply.

The flip side of a shared node: the event log shows *all* of the node's traffic, including other modules', and `unsubscribe` / `channelClose` affect topics and channels other modules opened.

### Running multiple instances on one machine

Give each instance its own session directory with `--user-dir`:

```bash
# terminal A
nix run . -- --user-dir ~/.local/share/delivery_demo_a
# terminal B
nix run . -- --user-dir ~/.local/share/delivery_demo_b
```

Then subscribe both to the same content topic and send from one — the other fires `messageReceived`. For channels, run `channelCreate` on both with the *same* `channelId`, then `channelSend` from one and watch `channelMessageReceived` on the other.

The demo specifies no ports, and its layered config gets ephemeral p2p ports from `logos-delivery` (defaulted to `0`), so the OS assigns free ports per instance — the underlying waku listeners (TCP, discv5, …) don't collide.

`--user-dir` is what keeps the two nodes' **storage** apart: the standalone app hands every module its own directory under `<session dir>/module_data`, and the delivery module points the node's storage there. Without it every instance shares the default application data location.

## References

- [Journey doc — Use the Logos Delivery module API from an app](https://github.com/logos-co/logos-docs/blob/main/docs/messaging/journeys/use-the-logos-delivery-module-api-from-an-app.md)
- [`logos-delivery-module` @ v0.4.0](https://github.com/logos-co/logos-delivery-module/tree/v0.4.0) — the module this demo drives
- [`logos-module-builder` — the Nix flake library this demo builds with](https://github.com/logos-co/logos-module-builder)
- [Logos module developer guide](https://github.com/logos-co/logos-tutorial/blob/master/logos-developer-guide.md) — full walkthrough of module dev, `LogosResult`, generated wrappers
- [LIP-23 — content topic format](https://lip.logos.co/messaging/informational/23/topics.html)

## License

Dual-licensed under MIT and Apache 2.0, matching the rest of the Logos module ecosystem.
