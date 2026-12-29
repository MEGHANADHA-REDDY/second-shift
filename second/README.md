# Second Shift implementation

See [START-HERE.md](../START-HERE.md) for launch, test and hosting instructions. This is an Apache-2.0 simulation of bread donation dispatch. The Apache-2.0 [nsDeploy runtime](https://github.com/cognizant-ai-lab/nsdeploy) is bundled in dist/engine with its license. The local change to engine.js exports its existing Session class.

## Execution

The planner manifest points to rescue.json, a JSON serialization of a Neuro SAN graph. The default model name bounded-route-search identifies a keyless deterministic adapter in runtime.js. It handles structured tool calls, not free-form instructions. Dispatcher asks Intake to read the registered snapshot action. Intake calls linked peers concurrently through the nsDeploy tool table. A graph is bound only after the user approves the origin, and links exist only for that browser session. Published defaults are in links.json. No caller override is saved.

The loader requires an exact network name, a graph within the same approved directory, a single leaf with an integer quantity input, and the second-shift/1 contract. It also accepts the original unversioned receiver leaf. Capacity and optional reserve are integers from 0 through 999. Closing is minutes after midnight, 1 through 1440. Each approved graph is reduced to its safe declarative fields, compiled as an AgentNetwork and registered as a Session. No peer code, model override or tool catalog is imported. The caller executes the peer locally and receives cap and close through the normal nsDeploy tool-result path.

In live mode the approved receiver runs an independent page inside a sandboxed cross-origin frame. The frame reads its own policy, announces net capacity, replies to a proposed quantity and acknowledges the chosen allocation. Quantity zero clears a disabled stop. Origin, window, protocol, request ID and pack bounds are checked. No receiver receives another receiver's route or the driver's briefing key. Ordinary browser requests expose network metadata. The peer offer supersedes the static capacity for that turn. Silence is a failure, and an unacknowledged route remains an estimate. Simulated messages do not reserve stock or write external records.

Navigator uses solve(stops, quantity, minutes) to enumerate ordered stop subsets and maximize allocation, breaking ties by duration. IDs 1–3 index a fixed symmetric travel matrix. Index 0 is pickup. Assumptions include one vehicle, identical packs, four minutes per stop, no waiting, no return leg and same-day closing deadlines. Recovery searches for the latest earlier departure attaining the best possible match under that snapshot. This works because earlier departures never reduce feasibility in this model. Trying the suggested time requests new offers. The optional one-shot AI briefing is outside routing.

## Limits and tests

Fictional organizations, locations and travel times. No live traffic, identity verification, food safety checks, real bookings, shared inventory or persistent cross-tab state. The historical NYC context is from [NYC Food Policy Research Agenda, page 5](https://www.nyc.gov/assets/foodpolicy/downloads/pdf/SettingtheTable_ResearchAgenda.pdf).

test.mjs exercises graph, privacy, permissions, malformed inputs, routing and mocked inference. session.mjs tests the DOM, rapid changes and disconnect. browser.mjs verifies the full three-site flow, including a failed receiver request and mock briefing. Diagnostic checks and evidence export use browser execution. Only selected trace fields are exported. Evidence is for debugging, not a signed attestation.
