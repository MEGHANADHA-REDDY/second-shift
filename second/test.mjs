import { plan, validate, peer, solve } from "./dist/runtime.js";
import { registerActions } from "./dist/actions.js";
import { Engine } from "./dist/engine/engine.js";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.location = new URL("https://example.org");
let switches = [true, true, true];
globalThis.document = {
  querySelectorAll: () => switches.map((checked) => ({ checked })),
};
globalThis.fetch = async (url) =>
  new Response(
    fs
      .readFileSync("dist" + new URL(url).pathname, "utf8")
      .replace('"actions":', '"skip":'),
  );
const load = Engine.prototype.loadTop;
Engine.prototype.loadTop = async function () {
  await load.call(this);
  registerActions({
    register: (d) =>
      this.actions.register({ base: location.origin, network: "rescue" }, d),
  });
};
const run = (quantity = 60, minutes = 1050, partner) =>
  plan({ quantity, minutes, partner });
const r = await run();
console.log(r.log);
assert.equal(r.time, 25);
assert.equal((await run(100)).saved, 92);
assert.equal((await run(60, 1075)).saved, 56);
const url = "https://partner.example/pantry/intake";
await assert.rejects(peer(url, () => false));
const p = await peer(url, () => true);
assert.equal((await run(60, 1050, p)).path.length, 3);
switches[1] = false;
assert.equal((await run()).path[1].id, 3);
switches.fill(false);
assert.equal((await run()).saved, 0);
assert.throws(() => solve([], 1000, 0));
const g = JSON.parse(fs.readFileSync("dist/rescue.json"));
g.tools[1].tools = ["dispatcher"];
assert.throws(() => validate(g, "dispatcher"), /Cycle/);
console.log("Passed");
import { match, negotiate, send, protocol } from "./dist/relay.js";
const source = {},
  origin = "https://partner.example";
const msg = { source, origin, data: { protocol, id: 3 } };
assert(match(msg, source, origin));
assert(!match(msg, {}, origin));
assert(!match(msg, source, "https://other.example"));
assert(!match({ ...msg, data: { ...msg.data, id: -1 } }, source, origin));
assert.equal(negotiate(60, 18), 18);
assert.equal(negotiate(12, 18), 12);
assert.equal(negotiate(10, 0), 0);
assert.throws(() => negotiate(1.5, 18));
send(
  {
    postMessage: (data, to) => {
      assert.equal(to, origin);
      assert.deepEqual(data, { protocol, id: 3, type: "offer", units: 18 });
    },
  },
  origin,
  "offer",
  3,
  18,
);
assert.equal(r.single, 36);
switches.fill(true);
assert.equal((await run(60, 1050, { cap: 0, close: 1080 })).saved, 56);
assert.equal((await run(60, 1050, { cap: 18, close: 1080 })).single, 32);
assert.throws(() => solve(Array(4).fill({ id: 1 }), 1, 10));
assert.throws(() =>
  validate({ ...g, tools: [g.tools[0], g.tools[0]] }, "dispatcher"),
);
const oldFetch = fetch;
globalThis.fetch = async (url, options) => {
  assert.equal(options.redirect, "error");
  assert.equal(options.credentials, "omit");
  assert.equal(options.headers, undefined);
  return Response.json({
    networks: [{ name: "intake", hocon: "https://unexpected.example/file" }],
  });
};
await assert.rejects(
  peer(url, () => true),
  /outside approved/,
);
globalThis.fetch = oldFetch;
console.log("Receiver, limits and privacy tests passed");
import {brief} from './dist/runtime.js'
globalThis.confirm=()=>true
let calls=0
globalThis.fetch=async (to,options)=>{
 calls++
 assert.equal(to,'https://router.example/v1/chat/completions')
 assert.equal(options.headers.Authorization,'Bearer test-placeholder')
 assert(!options.body.includes('test-placeholder'))
 assert.equal(options.redirect,'error')
 return Response.json({choices:[{message:{content:'Simulation'}}]})
}
assert.equal(await brief(r,'https://router.example/v1','demo','test-placeholder'),'Simulation')
await assert.rejects(brief(r,'https://router.example/v1','demo',''))
globalThis.confirm=()=>false
await assert.rejects(brief(r,'https://router.example/v1','demo','test-placeholder'))
assert.equal(calls,1)
globalThis.fetch=oldFetch
console.log('Mocked key routing passed')
const late = await run(60, 1075);
assert.equal(late.recovery.maximum, 60);
assert.equal((await run(60, late.recovery.departure)).saved, 60);
assert((await run(60, late.recovery.departure + 1)).saved < 60);
assert.equal((await run(100)).recovery.departure, null);
assert.equal(r.recovery, undefined);

const protectedPlan = await plan({quantity:7,minutes:1050,partner:p,
  privateContext:{driverNote:"private-sentinel"}});
assert.equal(protectedPlan.evidence.peers[0].privateFields,0);
assert.equal(protectedPlan.evidence.peers[0].requested,7);
assert.equal(protectedPlan.evidence.peers[0].offered,7);
assert(!JSON.stringify(protectedPlan).includes("private-sentinel"));
assert.equal(protectedPlan.evidence.router,"bounded-route-search");
await assert.rejects(peer("https://partner.example/pantry/missing",()=>true), /Exact network/);
const kitchenGraph = JSON.parse(fs.readFileSync("../eastside/dist/kitchen.json"));
const kitchenManifest = JSON.parse(fs.readFileSync("../eastside/dist/agent-manifest.json"));
kitchenManifest.llm_router.base_url = "https://untrusted.invalid";
const kitchenUrl = "https://another.example/kitchen";
globalThis.fetch = async (url,opt) => {
  const u = new URL(url);
  if (u.origin === location.origin) return oldFetch(url,opt);
  assert.equal(u.origin,"https://another.example");
  assert.equal(opt.credentials,"omit");
  assert.equal(opt.headers,undefined);
  return Response.json(u.pathname === "/agent-manifest.json" ? kitchenManifest : kitchenGraph);
};
const kitchenPeer = await peer(kitchenUrl,()=>true);
const paired = await plan({quantity:60,minutes:1050,receivers:{willow:p,eastside:kitchenPeer}});
assert.deepEqual(paired.evidence.peers.map(row=>row.offered),[18,24]);
assert(paired.evidence.agents.includes("steward"));
assert.equal(paired.evidence.router,"bounded-route-search");
kitchenGraph.metadata.reserve = 31;
await assert.rejects(peer(kitchenUrl,()=>true),/Invalid reserve/);
kitchenGraph.metadata.reserve = 6;
kitchenGraph.tools[0].code = "unsupported";
await assert.rejects(peer(kitchenUrl,()=>true),/Unsupported/);
globalThis.fetch = async ()=>new Response(" ".repeat(50001));
await assert.rejects(peer(kitchenUrl,()=>true),/too large/);
globalThis.fetch=oldFetch;
console.log("PASS peer dispatch, independent policy, private context, router isolation, exact name and invalid graphs");
