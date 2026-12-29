import { JSDOM } from "jsdom";
import fs from "node:fs";
import { registerHooks } from "node:module";
globalThis.location = new URL("https://example.org");
globalThis.document = new JSDOM(fs.readFileSync("dist/index.html", "utf8"), {
  url: location.href,
}).window.document;
globalThis.fetch = async (u) =>
  new Response(fs.readFileSync("dist" + new URL(u, location).pathname));
registerHooks({
  resolve(spec, ctx, next) {
    return next(
      spec === "https://example.org/actions.js"
        ? "file://" + process.cwd() + "/dist/actions.js"
        : spec,
      ctx,
    );
  },
});
import assert from "node:assert/strict";
globalThis.window = document.defaultView;
window.HTMLElement.prototype.scrollIntoView = () => {};
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const remote = "https://willow-pantry-demo.congenialacorn32.chatgpt.site";
const fixture = fetch;
globalThis.fetch = async (u, opt) => {
  if (new URL(u, location).origin === remote)
    return fixture("/pantry" + new URL(u).pathname);
  return fixture(u);
};
await import("./dist/app.js");
const el = (id) => document.getElementById(id);
async function until(fn) {
  for (let i = 0; i < 100; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw Error(el("history").textContent + " " + el("report").textContent);
}
await until(() => el("history").textContent.includes("Dispatcher"));
el("live").click();
await until(() => el("begin"));
el("begin").click();
await until(() => document.querySelector("iframe"));
const frame = document.querySelector("iframe").contentWindow;
const relay = fs
  .readFileSync("dist/relay.js", "utf8")
  .replaceAll("export ", "");
let cap = 18,
  receive;
const parent = {
  postMessage: (data, target) => {
    assert.equal(target, location.origin);
    queueMicrotask(() =>
      window.onmessage({ data, source: frame, origin: remote }),
    );
  },
};
const fakeWindow = { parent, addEventListener: (type, cb) => (receive = cb) };
frame.postMessage = (data, target) => {
  assert.equal(target, remote);
  assert.deepEqual(Object.keys(data).sort(), [
    "id",
    "protocol",
    "type",
    "units",
  ]);
  queueMicrotask(() =>
    receive({ data, source: parent, origin: location.origin }),
  );
};
const link = Function(
  "window",
  "config",
  relay + ";return receiver(config)",
)(fakeWindow, {
  host: location.origin,
  capacity: () => cap,
  onEvent: () => {},
});
await until(() => el("sync").textContent.includes("Agreed"));
assert.equal(document.querySelectorAll(".stop").length, 3);
assert(el("exchange").textContent.includes("countered with 18"));
cap = 36;
link.announce();
await until(
  () =>
    el("exchange").textContent.includes("countered with 36") &&
    el("sync").textContent.includes("Agreed"),
);
assert.equal(document.querySelectorAll(".stop").length, 2);
cap = 18;
link.announce();
cap = 0;
link.announce();
await until(() => el("status").textContent.includes("4 unplaced"));
assert(el("gain").textContent.includes("24 extra"));
el("disconnect").click();
await until(() => el("status").textContent.includes("Full match"));
assert(!document.querySelector("iframe"));
console.log(
  "Live DOM simulation passed: offer, replan, rapid closure and disconnect.",
);
el("diagnose").click();
await until(() => el("checks").textContent.includes("Local receiver fixture"));
console.log(el("checks").textContent);
assert(!el("checks").textContent.includes("FAIL"));
