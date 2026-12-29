import {
  active,
  stop,
  connect,
  beginTurn,
  allocate,
  impact,
  record,
} from "./live.js";
import { start, sites, plan, peer, brief, read } from "./runtime.js";
import { setPlan } from "./actions.js";
import { initDispatcher } from "./dispatcher.js";
const cancelQuestion = initDispatcher();
const $ = (id) => document.getElementById(id),
  time = (m) =>
    (Math.floor(m / 60) % 12 || 12) +
    ":" +
    String(m % 60).padStart(2, "0") +
    (m >= 720 ? " PM" : " AM");
let partners = [],
  revision = 0;
function inputs() {
  $("options").innerHTML = sites
    .map(
      (s, i) =>
        `<label class=option><i>${"ABC"[i]}</i><div>${s.name}<em>${(partners[i] || s).cap} packs · by ${time((partners[i] || s).close)} · ${partners[i] ? (active() ? "Live" : "Snapshot") : "Local"}</em></div><input type=checkbox checked aria-label="Include ${s.name}"></label>`,
    )
    .join("");
}
function draw(r) {
  const stops = [start, ...sites];
  let roads = "",
    pins = "";
  for (let i = 0; i < 17; i++)
    for (let j = 0; j < 10; j++) {
      let x = i * 55 - 100,
        y = j * 45 - 100;
      roads += `<rect x="${x}" y="${y}" width="49" height="39" rx="5" fill="${(i * 31 + j * 7) % 13 === 1 ? "#c7dfb3" : ["#ebe9dc", "#e9e6d9", "#eeecdf"][(i + j) % 3]}"/>`;
    }
  let line = "M105 197",
    prev = start;
  for (const p of r.path) {
    const mid = (p.x + prev.x) / 2;
    line += " H" + mid + " V" + p.y + " H" + p.x;
    prev = p;
  }
  for (const [i, s] of stops.entries()) {
    const n = r.path.findIndex((p) => p.id === i) + 1,
      c = i ? (n ? "#104c3b" : "#78857e") : "#e66829";
    pins += `<g transform="translate(${s.x} ${s.y})"><circle r="18" fill="${c}" stroke="white" stroke-width="4"/><text y="5" fill="white">${i ? "ABC"[i - 1] : "S"}</text><rect x="-74" y="-55" width="148" height="31" rx="9" fill="white"/><text y="-34" fill="#18382f">${s.name}</text></g>`;
  }
  $("map").innerHTML =
    `<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 660 333" role="img" aria-label="Schematic delivery route"><rect width="660" height="333" fill="#fffdf5"/><g transform="rotate(-12 330 160)">${roads}</g><path d="M-25 311Q190 334 238 165T426 -18" fill="none" stroke="#a7d5dd" stroke-width="38"/><path d="M0 120L660 265M0 230L660 77" stroke="#fffdf8" stroke-width="12"/><g fill="none" stroke-linejoin="round"><path d="${line}" stroke="white" stroke-width="11"/><path d="${line}" stroke="#17634d" stroke-width="6"/></g><g text-anchor="middle" font-family="Arial" font-size="15" font-weight="bold">${pins}</g></svg>`;
}
function pendingPlan() {
  cancelQuestion();
  setPlan(null);
  $("proof").hidden = true;
  $("proof").replaceChildren();
  $("gain").textContent = "Checking capacity…";
  $("comparison").textContent = "";
  $("bars").replaceChildren();
  $("report").textContent = "Replanning…";
  $("map").replaceChildren();
  $("status").textContent = "Checking";
}
async function run() {
  pendingPlan();
  let rev = ++revision;
  const [h, m] = $("when").value.split(":").map(Number);
  try {
    const receivers = active() ? beginTurn() : Object.fromEntries(partners.flatMap((p,i) => [[i ? "eastside" : "willow",p]]));
    const quantity = +$("qty").value;
    if (!$("config").checkValidity() || !Number.isInteger(quantity))
      throw Error("Enter a valid departure time and 1–999 packs.");
    const r = await plan({
      quantity,
      minutes: h * 60 + m,
      receivers,
    });
    if (rev !== revision) return;
    if (active()) allocate(r);
    impact(r);
    setPlan(r);
    const proof = $("proof");
    proof.hidden = false;
    const title = document.createElement("summary");
    const count = r.evidence.peers.length;
    title.textContent = "Execution trace · " + (count ? count + " peer call" + (count === 1 ? "" : "s") : "Local plan");
    const path = document.createElement("p");
    path.textContent = "Browser · " + r.evidence.router + " · Agents started: " + r.evidence.agents.join(", ");
    proof.append(title,path);
    for (const call of r.evidence.peers) {
      const row = document.createElement("p");
      row.textContent = call.origin+"/"+call.network+" · "+call.requested+" requested · "+call.offered+" offered · "+call.privateFields+" private fields";
      proof.append(row);
    }
    const download = document.createElement("button");
    download.className = "outline";
    download.textContent = "Download execution JSON";
    download.onclick = () => {
      const a = document.createElement("a");
      a.download = "second-shift-trace.json";
      a.href = URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:"application/json"}));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href),1000);
    };
    proof.append(download);
    draw(r);
    $("status").textContent =
      r.saved === r.quantity
        ? "✓ Full match"
        : r.quantity - r.saved + " unplaced";
    $("report").innerHTML =
      `<div class=stats><div><b>${r.saved} / ${r.quantity}</b><em>Packs matched</em></div><div><b>${r.time} min</b><em>Trip duration</em></div><div><b>${r.saved ? time(r.minutes + r.time) : "—"}</b><em>Finish time</em></div></div>` +
      r.path
        .map(
          (p, i) =>
            `<div class=stop><i>${i + 1}</i><div><b>${p.name}</b><em>${time(p.arrival)} · ${p.drive} min drive · ${p.source}</em></div><b>${p.units} packs</b></div>`,
        )
        .join("") +
      (r.saved < r.quantity
        ? r.recovery.departure === null
          ? `<p class=warn>${r.quantity-r.saved} packs stay at pickup. Leaving earlier won’t help with these limits. Check for another receiver or more capacity.</p>`
          : `<div class=warn><strong>Match ${r.recovery.maximum-r.saved} more packs</strong><p>Leave by ${time(r.recovery.departure)} to place ${r.recovery.maximum} of ${r.quantity} with the same receivers available.</p><button id=earlier>Try ${time(r.recovery.departure)}</button></div>`
        : "") +
      `<div class=row><button id=trace>Why this route?</button>${r.saved ? "<button id=save>Driver sheet ↓</button>" : ""}</div>`;
    if ($("earlier")) $("earlier").onclick = () => {
      const m = r.recovery.departure;
      $("when").value = [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, "0")).join(":");
      run();
    };
    $("trace").onclick = () => {
      show(
        "<h2>Route decision</h2><p>" +
          r.log.map((a) => a.join(" · ")).join("<br>") +
          "</p>We maximize delivered packs, then minimize trip time. Each stop takes 4 minutes to unload." +
          r.path
            .map(
              (p) =>
                "<p><b>" +
                p.name +
                "</b><br>Finish at " +
                time(p.arrival + 4) +
                " · " +
                (p.close - p.arrival - 4) +
                " minutes before closing</p>",
            )
            .join("") +
          '<p>Travel minutes are fixed sample estimates. The map is schematic.</p><details><summary>Optional AI driver briefing</summary><p>Use an OpenAI-compatible router with browser access. Key is used once.</p><label>Router base URL<input id=router placeholder="https://router.example/v1"></label><label>Model<input id=model></label><label>Key<input type=password autocomplete=off id=key></label><button class=primary id=briefing>Review request</button><p id=answer></p></details>',
      );
      $("briefing").onclick = async () => {
        const answer = $("answer"),
          secret = $("key").value;
        $("key").value = "";
        answer.textContent = "Preparing…";
        try {
          answer.textContent = await brief(
            r,
            $("router").value.trim(),
            $("model").value.trim(),
            secret,
          );
        } catch (e) {
          answer.textContent =
            "Briefing unavailable. Check the router, CORS and credentials.";
        }
      };
    };
    if ($("save"))
      $("save").onclick = () => {
        const a = document.createElement("a");
        a.download = "driver-sheet.txt";
        a.href = URL.createObjectURL(
          new Blob([
            [
              "SECOND SHIFT / SIMULATION - ESTIMATE ONLY, NO BOOKINGS",
              time(r.minutes) +
                " Collect " +
                r.saved +
                " bread packs at " +
                start.name,
              ...r.path.map(
                (p) =>
                  time(p.arrival) +
                  " " +
                  p.name +
                  " (" + p.source + ") — unload " +
                  p.units +
                  " by " +
                  time(p.close),
              ),
              r.quantity - r.saved + " remain at pickup",
            ].join("\n"),
          ]),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
  } catch (e) {
    if (rev !== revision) return;
    setPlan(null);
    if (active()) $("sync").textContent = "Plan paused · No verified allocation";
    $("gain").textContent = "Plan paused";
    $("comparison").textContent = "";
    $("bars").replaceChildren();
    record(e.message);
    $("status").textContent = "Paused";
    $("report").textContent = e.message;
    $("map").replaceChildren();
  }
}
function show(t) {
  document.querySelector("article").innerHTML = t;
  $("modal").showModal();
}
$("closeBtn").onclick = () => $("modal").close();
$("guide").onclick = () =>
  show(
    "<h2>Try a rescue</h2><p>Select Live receivers, connect and change the capacity in a receiver panel. The route recalculates after each offer.</p><p>Start with 60 bread packs. Switch off Eastside Kitchen to simulate an unexpected closure. Watch Harbor House take the second delivery.</p><p>Try leaving at 5:55 PM. Review unplaced packs and download a driver sheet for the feasible stops.</p>All organizations are fictional. This plans logistics only. Confirm acceptance, food safety and actual travel times before any real trip.",
  );
$("network").onclick = () => {
  show(
    `<h2>Agent network</h2><p>Dispatcher → Intake → linked receivers → Navigator</p><p>If packs remain, Dispatcher asks Recovery to check earlier departures.</p>Local search · no key required<p><a href="agent-manifest.json" target=_blank>Manifest</a> · <a href="rescue.json" target=_blank>Graph</a> · <a href="runtime.js" target=_blank>Runtime</a></p><hr><h3>Load a receiver snapshot</h3><p>Choose which sample stop to update. A snapshot replaces live mode. The receiver runs locally for each proposal.</p><label>Sample stop <select id=slot><option value=0>Willow Pantry</option><option value=1>Eastside Kitchen</option></select></label><label>Network URL<input id=url value="https://willow-pantry-demo.congenialacorn32.chatgpt.site/intake"></label><p id=error role=alert></p><button class=primary id=load>Review connection</button><button id=reset>Restore local capacity</button>`,
  );
  $("slot").onchange = async () => {
    const input = $("url"), slot = +$("slot").value;
    input.value = "";
    const links = await read(new URL("links.json",location));
    const target = links.networks.rescue[slot ? "eastside" : "willow"];
    if (input.isConnected && +$("slot").value === slot && !input.value && !target.includes(".invalid/")) input.value = target;
  };
  $("load").onclick = async () => {
    try {
      const url = $("url").value;
      const slot = +$("slot").value;
      const load = $("load");
      const next = await peer(url, confirm.bind(window));
      if (!load.isConnected || !$("modal").open) return;
      stop();
      partners = [];
      partners[slot] = next;
      record(
        "Read capacity from " + new URL(url).origin + " · one-time snapshot",
      );
      refresh();
    } catch (e) {
      if ($("error")) $("error").textContent = e.message;
    }
  };
  $("reset").onclick = () => {
    stop();
    partners = [];
    refresh();
  };
};
$("disconnect").onclick = () => {
  stop();
  record("Disconnected · local limits restored");
  partners = [];
  refresh();
};
$("live").onclick = async () => {
  if (active()) return $("session").scrollIntoView();
  show("<h2>Live receivers</h2><p id=failure>Reading local links…</p>");
  const panel = $("failure");
  try {
    const [links,manifest] = await Promise.all(["links.json","agent-manifest.json"].map(path => read(new URL(path,location))));
    if (!panel.isConnected || !$("modal").open) return;
    const options = ["willow","eastside"].map((slot,i) => {
      const url = new URL(links.networks.rescue[slot]);
      if (url.username || url.password || url.hash || url.search || url.pathname.split("/").length !== 2 || !manifest.allowed_peers.includes(url.origin) || url.origin === location.origin)
        throw Error("Receiver outside planner policy");
      return {slot,id:i+1,label:sites[i].name,url:url.href,origin:url.origin};
    }).filter(p => !p.origin.endsWith(".invalid"));
    if (new Set(options.map(p => p.origin)).size !== options.length) throw Error("Duplicate receiver origin");
    show(`<h2>Choose live receivers</h2><p>For this session, allow the selected sites to load public graphs and embedded controls. They receive proposed and assigned pack counts as you edit, plus normal web request metadata. Your route and key stay out of this exchange.</p>
      <div id=choices></div><p>Unchecked sites use local estimates. No bookings or shared inventory.</p>
      <button class=primary id=begin>Connect and share counts</button><p id=failure role=alert></p>`);
    for (const option of options) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = true;
      option.input = input;
      const detail = document.createElement("em");
      detail.textContent = option.origin;
      label.append(input,option.label,detail);
      $("choices").append(label);
    }
    const begin = $("begin");
    begin.onclick = async () => {
      const selected = options.filter(p => p.input.checked);
      if (!selected.length) return $("failure").textContent = "Choose at least one receiver.";
      begin.disabled = true;
      options.forEach(p => p.input.disabled = true);
      try {
        const peers = await Promise.all(selected.map(async ({id,slot,label,url}) =>
          ({id,slot,label,...await peer(url,()=>true)})));
        if (!begin.isConnected || !$("modal").open) return;
        $("modal").close();
        record("Session approved for "+peers.map(p => p.label).join(", "));
        revision++;
        partners = [];
        pendingPlan();
        $("status").textContent = "Connecting";
        connect(peers, limits => {
          partners = [];
          for (const p of limits) partners[p.id-1] = p;
          refresh();
        });
      } catch (e) {
        if (!begin.isConnected) return;
        begin.disabled = false;
        options.forEach(p => p.input.disabled = false);
        $("failure").textContent = "Connection failed. "+e.message+" Try a single receiver.";
      }
    };
  } catch (e) { panel.textContent = e.message; }
};
function refresh() {
  const active = [...document.querySelectorAll(".option input")].map(
    (a) => a.checked,
  );
  if ($("modal").open) $("modal").close();
  $("network").textContent = partners.length ? "Intake linked ✓" : "Agent network ↗";
  inputs();
  document
    .querySelectorAll(".option input")
    .forEach((a, i) => (a.checked = active[i]));
  run();
}
$("config").oninput = run;
$("config").onsubmit = (e) => {
  e.preventDefault();
  run();
  $("top").scrollIntoView({ behavior: "smooth", block: "nearest" });
};
inputs();
run();
$("diagnose").onclick = async () => {
  $("checks").textContent = "Checking…";
  try {
    const { diagnostics } = await import("./checks.js");
    $("checks").textContent = await diagnostics();
  } catch (e) {
    $("checks").textContent = "Check failed · " + e.message;
  }
};
$("modal").addEventListener("close", () => {
  if ($("key")) $("key").value = "";
});
