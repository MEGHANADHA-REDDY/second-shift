import { match, packs, send } from "./relay.js";
const $ = id => document.getElementById(id);
let channels = [], generation = 0, seq = 0, previous;
export function record(message) {
  const log = $("history");
  log.textContent = [
    new Date().toLocaleTimeString() + "  " + message,
    ...log.textContent.split("\n"),
  ]
    .slice(0, 36)
    .join("\n");
}
function line(message) {
  const item = document.createElement("li");
  item.textContent = message;
  $("exchange").append(item);
  record(message);
}
export const active = () => channels.length > 0;
function cancel() {
  generation++;
  for (const c of channels) {
    clearTimeout(c.timer);
    c.pending?.reject(Error("Replanning"));
    c.pending = null;
    c.id = c.expected = undefined;
    c.ack = false;
  }
}
export function stop() {
  cancel();
  for (const c of channels) {
    clearTimeout(c.ready);
    c.frame.remove();
  }
  channels = [];
  previous = undefined;
  window.onmessage = null;
  $("session").hidden = true;
  $("live").textContent = "Live receivers";
}

export function connect(peers, onCapacity) {
  stop();
  $("session").hidden = false;
  $("live").textContent = "Live session";
  $("exchange").replaceChildren();
  $("sync").textContent = "Waiting for receivers…";
  $("host").textContent = peers.map(p => new URL(p.url).host).join(" · ");
  $("window").classList.toggle("pair", peers.length === 2);
  channels = peers.map(peer => {
    const frame = document.createElement("iframe");
    frame.title = peer.label + " capacity controls";
    frame.referrerPolicy = "no-referrer";
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    const c = {peer, frame, origin:new URL(peer.url).origin};
    c.ready = setTimeout(() => {
      if (c.limit !== undefined) return;
      $("status").textContent = $("gain").textContent = "Plan paused";
      $("sync").textContent = $("report").textContent = peer.label + " unavailable. Disconnect and retry.";
      record($("sync").textContent);
    },10000);
    return c;
  });
  window.onmessage = event => {
    const c = channels.find(ch => match(event,ch.frame.contentWindow,ch.origin));
    if (!c || !packs(event.data.units)) return;
    const {id,type,units} = event.data;
    if (type === "capacity" && id === 0) {
      clearTimeout(c.ready);
      c.limit = units;
      if (channels.every(ch => ch.limit !== undefined))
        onCapacity(channels.map(ch => ({...ch.peer,cap:ch.limit})));
    } else if (id === c.id && type === "offer" && c.pending &&
               units === Math.min(c.limit,c.pending.request)) {
      clearTimeout(c.timer);
      line(c.peer.label + (units < c.pending.request ? " countered with " : " offered ") + units + " packs.");
      c.pending.resolve(units);
      c.pending = null;
    } else if (type === "ack" && id === c.id && units === c.expected && !c.ack) {
      c.ack = true;
      clearTimeout(c.timer);
      record(c.peer.label+" acknowledged "+units+" packs.");
      if (channels.every(ch => ch.ack)) $("sync").textContent = "✓ Agreed in simulation · No reservation";
    }
  };
  for (const c of channels) {
    c.frame.src = c.origin + "/";
    $("window").append(c.frame);
  }
  $("session").scrollIntoView({block:"start",behavior:"smooth"});
}

export function beginTurn() {
  cancel();
  const turn = generation;
  $("exchange").replaceChildren();
  $("sync").textContent = "Checking offers…";
  return Object.fromEntries(channels.map(c => [c.peer.slot,{
    ...c.peer, cap:c.limit,
    offer(request) {
      if (generation !== turn || c.limit === undefined || c.id !== undefined)
        throw Error("Receiver not ready");
      c.id = ++seq;
      line("Intake → "+c.peer.label+" · "+request+" packs requested");
      return new Promise((resolve,reject) => {
        c.pending = {request,resolve,reject};
        c.timer = setTimeout(() => {
          c.pending = null;
          $("sync").textContent = c.peer.label+" did not respond · Plan paused";
          reject(Error("No verified offer"));
        },5000);
        send(c.frame.contentWindow,c.origin,"propose",c.id,request);
      });
    }
  }]));
}
export function allocate(result) {
  line("Navigator · "+(result.path.map(p => p.units+" to "+p.name).join(", ") || "no stops"));
  if (previous && previous.quantity === result.quantity) {
    const delta = result.saved - previous.saved;
    const duration = result.time - previous.time;
    if (delta) line(Math.abs(delta) + (delta > 0 ? " more" : " fewer") +
      " packs matched than in the previous plan.");
    else if (duration) line("Same pack count · " + Math.abs(duration) +
      (duration < 0 ? " minutes faster" : " minutes longer"));
  }
  previous = result;
  $("sync").textContent = "Waiting for acknowledgment…";
  for (const c of channels) {
    c.expected = result.path.find(p => p.id === c.peer.id)?.units || 0;
    c.timer = setTimeout(() => {
      $("sync").textContent = c.peer.label+" unconfirmed · Estimate only";
    },4000);
    send(c.frame.contentWindow,c.origin,"allocate",c.id,c.expected);
  }
}
export function impact(r) {
  $("gain").textContent = r.saved - r.single + " extra packs matched";
  $("comparison").textContent =
    "Compared with the best feasible single stop. " +
    (r.quantity - r.saved) +
    " of " +
    r.quantity +
    " packs remain at pickup.";
  $("bars").innerHTML = [
    ["Single stop", r.single],
    ["Multi-stop", r.saved],
  ]
    .map(
      ([name, n]) =>
        "<div>" +
        name +
        '<progress aria-label="' +
        name +
        '" value="' +
        n +
        '" max="' +
        r.quantity +
        '"></progress>' +
        n +
        "</div>",
    )
    .join("");
  record(r.log.map((a) => a.join(" · ")).join(" → "));
}
