// Second Shift receiver SDK. All quantities are packs, times are minutes after midnight.
export const protocol = "second-shift/1";
export function match(event, source, origin) {
  return (
    !!source &&
    event.source === source &&
    event.origin === origin &&
    event.data?.protocol === protocol &&
    Number.isSafeInteger(event.data.id) &&
    event.data.id >= 0
  );
}
export function packs(n) {
  return Number.isInteger(n) && n >= 0 && n <= 999;
}
export function negotiate(requested, capacity) {
  if (!packs(requested) || !packs(capacity)) throw Error("Invalid pack count");
  return Math.min(requested, capacity);
}
export function send(target, origin, type, id, units) {
  if (
    new URL(origin).origin !== origin ||
    !origin.startsWith("https://") ||
    !packs(units)
  )
    throw Error("Invalid destination or quantity");
  target.postMessage({ protocol, type, id, units }, origin);
}
export function receiver({ host, capacity, onEvent }) {
  const parent = window.parent;
  let proposal;
  function announce() {
    proposal = null;
    if (parent !== window) send(parent, host, "capacity", 0, capacity());
  }
  function listener(event) {
    if (parent === window || !match(event, parent, host)) return;
    const { type, id, units } = event.data;
    if (!packs(units) || !["propose", "allocate"].includes(type)) return;
    const limit = capacity(),
      offer = negotiate(units, limit);
    if (type === "propose") proposal = { id, offer };
    if (type === "allocate" && (!proposal || id !== proposal.id || units > proposal.offer || offer !== units)) {
      announce();
      return;
    }
    if (type === "allocate") proposal = null;
    onEvent({ type, units, offer });
    send(parent, host, type === "propose" ? "offer" : "ack", id, offer);
  }
  window.addEventListener("message", listener);
  announce();
  return {
    announce,
    dispose: () => window.removeEventListener("message", listener),
  };
}
