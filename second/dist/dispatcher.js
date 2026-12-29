import { Engine } from "./engine/engine.js";

// One question per session. Never carry credentials, prompts or approvals
// from the deterministic planner or a previous visitor question.
async function ask(question, key, model, signal) {
  if (!key || !model || !question) throw Error("Missing input");
  const engine = new Engine({byokKey: key, modelOverride: model});
  engine.onConsent = async () => "decline";
  engine.resolveLink = async () => null;
  await engine.loadTop();
  const llm = engine.top.llm;
  if (llm.baseUrl !== "https://api.openai.com/v1" || llm.mock)
    throw Error("Unexpected provider");
  const chat = llm.chat.bind(llm);
  let budget = 6;
  llm.chat = request => {
    signal.throwIfAborted();
    if (--budget < 0) throw Error("Request limit");
    return chat({...request, signal});
  };
  const answer = await engine.run(question);
  if (!answer.trim()) throw Error("Empty response");
  return answer;
}

export function initDispatcher() {
  const field = id => document.getElementById(id);
  const key = field("ask-key"), send = field("send"), reply = field("reply");
  let pending;
  function cancel() {
    pending?.abort();
    pending = null;
    send.disabled = false;
    reply.textContent = "";
  }
  function clear() {
    cancel();
    key.value = "";
  }
  field("clear-key").onclick = clear;
  window.addEventListener("pagehide", clear);
  field("ask").oninput = cancel;
  field("ask").onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    const turn = pending = new AbortController();
    send.disabled = true;
    reply.textContent = "Checking this route…";
    try {
      const answer = await ask(field("question").value.trim(), key.value.trim(),
        field("ask-model").value.trim(), AbortSignal.any([turn.signal, AbortSignal.timeout(90000)]));
      if (pending === turn) reply.textContent = answer;
    } catch {
      if (pending === turn) reply.textContent = "No answer. Check your OpenAI key, model and connection. Route planning still works without a key.";
    } finally {
      if (pending === turn) {
        pending = null;
        send.disabled = false;
      }
    }
  };
  return cancel;
}
