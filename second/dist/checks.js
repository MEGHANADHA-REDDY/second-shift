import { validate, peer, read, solve } from "./runtime.js";
import { match, protocol } from "./relay.js";
import { validateNetwork, AgentNetwork } from "./engine/kernel.js";
import { RemoteRegistry } from "./engine/remote.js";
import { consumeRemoteBudget } from "./engine/runner.js";
export async function diagnostics() {
  const lines = [];
  function rejects(name, fn, expected) {
    try {
      fn();
      lines.push("FAIL · " + name);
    } catch (e) {
      lines.push(
        (expected.test(e.message) ? "PASS" : "FAIL") +
          " · " +
          name +
          " — " +
          e.message,
      );
    }
  }
  const g = await read("rescue.json");
  validate(g, "dispatcher");
  const errors = validateNetwork(new AgentNetwork(g, "rescue")).errors;
  lines.push(
    (errors.length ? "FAIL" : "PASS") + " · nsDeploy graph validation",
  );
  const cycle = structuredClone(g);
  cycle.tools[1].tools.push("dispatcher");
  rejects("Cyclic delegation", () => validate(cycle, "dispatcher"), /Cycle/);
  rejects("Invalid front agent", () => validate(g, "missing"), /invalid entry/);
  rejects(
    "Route budget",
    () => solve(Array(4).fill({ id: 1 }), 1, 400),
    /budget/,
  );
  try {
    await peer("https://example.invalid/intake", () => false);
    lines.push("FAIL · Approval");
  } catch (e) {
    lines.push(
      (e.message === "Origin declined" ? "PASS" : "FAIL") + " · " + e.message,
    );
  }
  const registry = new RemoteRegistry();
  rejects("Composition cycle", () => registry.checkCycle(
    ["https://example.invalid::intake"],"https://example.invalid","intake"), /cycle/);
  const reason = consumeRemoteBudget({deadline:Date.now()+10000,remoteCalls:1,maxRemoteCalls:1},"test");
  lines.push((reason?.includes("limit") ? "PASS" : "FAIL")+" · Remote budget — "+reason);
  const source = {},
    message = {
      source,
      origin: "https://other.invalid",
      data: { protocol, id: 1 },
    };
  lines.push(
    (!match(message, source, location.origin) ? "PASS" : "FAIL") +
      " · Unapproved sender rejected",
  );
  const limits = await peer(location.origin + "/pantry/intake", () => true);
  lines.push(
    (limits.cap === 18 && limits.close === 1080 ? "PASS" : "FAIL") +
      " · Local receiver fixture",
  );
  return lines.join("\n");
}
