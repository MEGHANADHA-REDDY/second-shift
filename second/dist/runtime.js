import { AgentNetwork, validateNetwork } from "./engine/kernel.js";
export const sites = [
  { name: "Willow Pantry", cap: 36, close: 1080, x: 332, y: 91 },
  { name: "Eastside Kitchen", cap: 24, close: 1110, x: 535, y: 198 },
  { name: "Harbor House", cap: 32, close: 1090, x: 356, y: 287 },
];
export const start = { name: "Sunrise Bakery", x: 105, y: 197 };
const times = [
  [0, 8, 17, 11],
  [8, 0, 9, 12],
  [17, 9, 0, 8],
  [11, 12, 8, 0],
];
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function validate(g, front) {
  check(
    Array.isArray(g?.tools) && g.tools.length > 0 && g.tools.length <= 12,
    "Invalid graph or agent budget exceeded",
  );
  const map = new Map(g.tools.map((a) => [a.name, a]));
  check(
    map.size === g.tools.length &&
      map.has(front) &&
      front === g.metadata?.front_man,
    "Duplicate agent or invalid entry point",
  );
  const seen = new Set();
  function visit(n, path) {
    check(!path.includes(n), "Cycle in agent graph");
    if (seen.has(n)) return;
    const a = map.get(n);
    check(
      a &&
        /^[a-z]+$/.test(n) &&
        a.function?.parameters?.type === "object" &&
        a.function.description &&
        a.instructions &&
        Array.isArray(a.tools) &&
        !a.class &&
        !a.code,
      "Unsupported or missing agent",
    );
    a.tools.forEach((t) => {
      if (n === "intake" && ["willow","eastside"].includes(t) && Object.hasOwn(g.link_slots || {}, t)) return;
      visit(t, [...path, n]);
    });
    seen.add(n);
  }
  visit(front, []);
  check(seen.size === map.size, "Disconnected graph");
  return map;
}
export function solve(stops, quantity, minutes) {
  check(
    Array.isArray(stops) &&
      stops.length <= 3 &&
      new Set(stops.map((s) => s.id)).size === stops.length &&
      stops.every(
        (s) =>
          [1, 2, 3].includes(s.id) &&
          Number.isInteger(s.cap) &&
          s.cap >= 0 &&
          s.cap <= 999 &&
          Number.isInteger(s.close) &&
          s.close > 0 &&
          s.close <= 1440,
      ),
    "Invalid receiving sites or route budget exceeded",
  );
  check(
    Number.isInteger(quantity) &&
      quantity > 0 &&
      quantity <= 999 &&
      Number.isInteger(minutes) &&
      minutes >= 0 &&
      minutes < 1440,
    "Enter 1–999 packs and a departure time",
  );
  let best = { saved: 0, time: 0, path: [] },
    count = 0;
  function walk(path, last, time, saved) {
    check(++count <= 64, "Route budget exceeded");
    if (saved > best.saved || (saved === best.saved && time < best.time))
      best = { saved, time, path };
    for (const s of stops) {
      if (!s.cap || saved === quantity || path.some((p) => p.id === s.id))
        continue;
      const drive = times[last][s.id],
        end = time + drive + 4;
      if (minutes + end > s.close) continue;
      const units = Math.min(quantity - saved, s.cap);
      walk(
        [...path, { ...s, units, drive, arrival: minutes + end - 4 }],
        s.id,
        end,
        saved + units,
      );
    }
  }
  walk([], 0, 0, 0);
  return { ...best, count, quantity, minutes };
}
export async function read(url) {
  const r = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  check(r.ok, "Network artifact unavailable");
  const reader = r.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, t = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 50000) {
      await reader.cancel();
      throw Error("Artifact too large");
    }
    t += decoder.decode(value, {stream:true});
  }
  t += decoder.decode();
  return JSON.parse(t);
}
export async function peer(url, approve) {
  const u = new URL(url),
    name = u.pathname.split("/").pop(),
    base = new URL(".", u);
  check(
    (u.protocol === "https:" || u.origin === location.origin) &&
      name &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash,
    "Use an HTTPS network URL",
  );
  check(
    await approve(
      "Read manifest and network JSON from " +
        base +
        "? No credentials or route details sent.",
    ),
    "Origin declined",
  );
  const m = await read(new URL("agent-manifest.json", base)),
    entries = Array.isArray(m?.networks) ? m.networks.filter(e => e?.name === name) : [];
  check(entries.length === 1, "Exact network name unavailable");
  const e = entries[0],
    target = new URL(e.hocon, base);
  check(
    typeof e.hocon === "string" && !target.username && !target.password && !target.search && !target.hash && target.origin === base.origin && target.href.startsWith(base.href),
    "Network outside approved folder",
  );
  const g = await read(target),
    map = validate(g, e.front_man);
  check(
    map.size === 1 && g.metadata.name === name &&
      (g.metadata.contract === "second-shift/1" ||
       (g.metadata.contract === undefined && e.front_man === "receiver")),
    "Expected a compatible second-shift/1 receiver network",
  );
  check(!validateNetwork(new AgentNetwork(g, name)).errors.length, "Invalid published graph");
  const { capacity, closing, reserve = 0 } = g.metadata;
  check(Number.isInteger(reserve) && reserve >= 0 && reserve <= capacity, "Invalid reserve");
  check(
    Number.isInteger(capacity) &&
      capacity >= 0 &&
      capacity <= 999 &&
      Number.isInteger(closing) &&
      closing > 0 &&
      closing <= 1440,
    "Invalid intake limits",
  );
  // Compile a data-only subset. No remote modules, actions or router settings survive.
  const a = map.get(e.front_man);
  check(
    !a.tools.length && typeof a.instructions === "string" &&
      typeof a.function.description === "string" &&
      a.function.parameters.required?.length === 1 &&
      a.function.parameters.required[0] === "quantity" &&
      a.function.parameters.properties?.quantity?.type === "integer",
    "Unsupported receiver contract",
  );
  const graph = {
    metadata: { name, front_man: e.front_man, capacity, closing, reserve },
    tools: [
      {
        name: e.front_man,
        instructions: a.instructions,
        function: {
          description: a.function.description,
          parameters: {
            type: "object",
            properties: { quantity: { type: "integer" } },
            required: ["quantity"], additionalProperties: false,
          },
        },
        tools: [],
      },
    ],
  };
  return { cap: capacity - reserve, close: closing, graph, url: u.href, definition: target.href };
}
import { Engine, Session } from "./engine/engine.js";
// Earlier departures preserve feasibility because the model has only upper deadlines.
export function recover(stops, result) {
  const { quantity, minutes, saved } = result;
  const maximum = solve(stops, quantity, 0).saved;
  if (maximum === saved) return { maximum, departure: null };
  let low = 0, high = minutes;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (solve(stops, quantity, mid).saved === maximum) low = mid;
    else high = mid;
  }
  return { maximum, departure: low };
}

const reply = value => ({content: JSON.stringify(value), toolCalls: []});
function resultOf(message) {
  try { return JSON.parse(JSON.parse(message.content).text); }
  catch { throw Error("No verified result from " + message.name); }
}

// Use nsDeploy's ordinary remote dispatch and Session.invoke, but populate its
// cache only from the approved data-only loader. No peer module is imported.
function bindReceivers(engine, bindings) {
  const targets = new Map();
  const approved = new Set();
  for (const [slot, peer] of Object.entries(bindings)) {
    const {graph, url, definition, offer} = peer;
    const {name, closing, capacity, reserve} = graph.metadata;
    const base = new URL(".", url).href.slice(0,-1);
    const origin = new URL(url).origin;
    check(engine.top.network.linkSlots.has(slot), "Unknown receiver slot");
    if (offer) check(engine.top.network.getLink(slot) === url, "Live peer not published");
    else engine.runtimeAllowedPeers.add(origin); // explicit one-time URL approval
    engine._assertAllowedPeer(url, engine.top.manifest);
    targets.set(slot, url);
    approved.add(url);
    const network = new AgentNetwork(graph, name);
    const llm = {chat: async ({messages}) => {
      const {quantity} = JSON.parse(messages.at(-1).content);
      check(Number.isInteger(quantity) && quantity >= 0 && quantity <= 999, "Invalid proposal");
      // A live announcement supersedes the published snapshot. The receiver
      // applies its own reserve before announcing available capacity.
      const cap = offer ? await offer(quantity) : Math.min(quantity, capacity - reserve);
      check(Number.isInteger(cap) && cap >= 0 && cap <= quantity, "Invalid offer");
      return reply({cap, close:closing});
    }};
    engine.registry.set(base, name, new Session(engine, {
      base, network, llm, manifest:{allowed_peers:[]},
      fetchedUrls:{manifest:base+"/agent-manifest.json",hocon:definition}
    }));
  }
  // Never persist user-supplied bindings or fall back to stored links.
  engine.resolveLink = async slot => {
    check(targets.has(slot), "Receiver not approved");
    return targets.get(slot);
  };
  // Remote resolution may only retrieve the prevalidated session for this turn.
  const resolve = engine.resolveRemote.bind(engine);
  engine.resolveRemote = async (url, ...args) => {
    const u = new URL(url);
    const base = new URL(".",u).href.slice(0,-1);
    check(approved.has(url) && engine.registry.get(base,u.pathname.split("/").pop()),
      "Peer session unavailable");
    return resolve(url,...args);
  };
  engine.onConsent = async info => info.kind === "network" &&
    [...targets.values()].some(url => new URL(url).host === info.peerOrigin) ? "allow" : "decline";
}

export async function plan({ quantity, minutes, partner = null, receivers = {}, privateContext = {} }) {
  solve([], quantity, minutes);
  const engine = new Engine();
  await engine.loadTop();
  validate(engine.top.network.config, engine.top.manifest.networks[0].front_man);
  check(engine.top.manifest.llm_router?.model === "bounded-route-search" &&
    engine.top.manifest.llm_router.base_url === "local", "Unsupported planner model");
  if (partner?.graph) receivers = {willow:partner};
  bindReceivers(engine, receivers);
  const log = [], slots = ["willow","eastside"];
  let result, available, open, calls = 0;
  engine.top.llm.chat = async ({ tools, messages, parentSpan }) => {
    const agent = engine.trace.spans.get(parentSpan)?.agent;
    check(++calls <= 9, "Agent call budget exceeded");
    const has = name => tools.some(t => t.function.name === name);
    const call = (name,args) => {
      check(has(name), "Missing delegate " + name);
      return {type:"function",id:name,function:{name,arguments:JSON.stringify(args)}};
    };
    const delegate = (name,args) => ({content:"",toolCalls:[call(name,args)]});
    const last = messages.at(-1);
    if (agent === "dispatcher") {
      if (last.role === "user") return delegate("intake",{});
      const value = resultOf(last);
      if (last.name === "intake") {
        check(JSON.stringify(value) === JSON.stringify(available), "Unverified intake");
        return delegate("navigator",{stops:value});
      }
      if (last.name === "navigator") {
        check(JSON.stringify(value) === JSON.stringify(result), "Unverified route");
        if (value.saved < quantity) return delegate("recovery",{stops:available});
      } else {
        check(last.name === "recovery" && value.maximum >= result.saved, "Recovery failed");
        result.recovery = value;
      }
      log.push(["Dispatcher",result.saved+" packs assigned"]);
      return reply(result);
    }
    if (agent === "intake") {
      if (last.role === "user") {
        const action = engine.actions.entries.get(location.origin + "/rescue#snapshot");
        check(action?.effect === "read", "Snapshot unavailable");
        open = (await action.execute({})).filter(o => o.open).map(o => o.id);
        const toolCalls = Object.keys(receivers).map(slot => call(slot,{
          request:JSON.stringify({quantity:open.includes(slots.indexOf(slot)+1) ? quantity : 0})
        }));
        if (toolCalls.length) return {content:"",toolCalls};
      }
      const limits = messages.filter(m => m.role === "tool");
      check(limits.length === Object.keys(receivers).length,"Missing peer response");
      available = sites.map((site,i) => {
        const slot = slots[i], linked = receivers[slot];
        let limit = !i && !partner?.graph ? partner : null;
        if (linked) {
          limit = resultOf(limits.find(m => m.name === slot));
          check(Number.isInteger(limit.cap) && limit.cap >= 0 && limit.cap <= quantity &&
            limit.close === linked.close, "Invalid receiver response");
          log.push(["Intake → "+site.name,limit.cap+" packs offered"]);
        }
        const source = linked ? (linked.offer ? "Live" : "Snapshot") : "Local";
        return {...site,...limit,id:i+1,source};
      }).filter(s => s.cap > 0 && open.includes(s.id));
      log.push(["Intake",available.length+" receiving sites available"]);
      return reply(available);
    }
    const {stops} = JSON.parse(last.content);
    check(JSON.stringify(stops) === JSON.stringify(available),"Unverified site snapshot");
    if (agent === "navigator") {
      result = solve(stops,quantity,minutes);
      log.push(["Navigator",result.count+" feasible route prefixes checked"]);
      return reply(result);
    }
    check(agent === "recovery" && result && result.saved < quantity, "Unexpected delegate");
    const recovery = recover(stops,result);
    log.push(["Recovery",recovery.maximum+" packs possible across departure times"]);
    return reply(recovery);
  };
  const final = JSON.parse(await engine.run(JSON.stringify({quantity,minutes}),{slyData:privateContext}));
  check(result && final.saved === result.saved && log.at(-1)?.[0] === "Dispatcher","Incomplete agent run");
  const single = Math.max(0,...available.map(s => solve([s],quantity,minutes).saved));
  // Whitelist fields from actual nsDeploy spans. Do not export raw prompts,
  // application state, credentials or private-context values.
  const spans = [...engine.trace.spans.values()];
  const evidence = {
    router: engine.top.manifest.llm_router.model,
    agents: spans.filter(s => s.kind === "agent").map(s => s.agent),
    peers: spans.filter(s => s.kind === "remote_call").map(s => ({
      origin: new URL(s.fetchedUrls.manifest).origin,
      network: s.network,
      requested: JSON.parse(s.requestPayload.user_message.text).quantity,
      offered: JSON.parse(s.responsePreview).cap,
      privateFields: Object.keys(s.requestPayload.sly_data || {}).length,
      status:s.status
    }))
  };
  check(evidence.peers.length === Object.keys(receivers).length &&
    evidence.peers.every(p => p.status === "ok" && p.privateFields === 0), "Cannot verify peer execution");
  return {...final,log,single,evidence};
}
// Only route facts go to the explicitly chosen model. No planner actions are exposed.
export async function brief(result, base, model, key) {
  const u = new URL(base);
  check(
    u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      model &&
      key,
    "Enter an HTTPS base URL, model and key.",
  );
  check(
    confirm(
      "Send this route and your bearer key to " +
        u.origin +
        " for a driver briefing?",
    ),
    "Cancelled",
  );
  const {evidence, ...facts} = result;
  const res = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.timeout(25000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "Summarize this simulated bread rescue for the driver in three short sentences. Times are minutes after midnight. Preserve quantities and explain unplaced packs. Do not invent addresses or bookings.",
        },
        { role: "user", content: JSON.stringify(facts) },
      ],
    }),
  });
  check(res.ok, "Router rejected the request");
  const text = (await res.json()).choices?.[0]?.message?.content;
  check(typeof text === "string", "Missing response");
  return text;
}
