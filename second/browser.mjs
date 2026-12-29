import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe"});
const host = process.env.PLANNER || "http://127.0.0.1:8730";
const page = await browser.newPage({viewport:{width:1440,height:1060},reducedMotion:"reduce"});
const errors = [], requests = [];
page.on("pageerror",e=>errors.push(e.message));
page.on("request",r=>requests.push(r));
page.setDefaultTimeout(9000);
const agreed = () => page.locator("#sync").filter({hasText:"Agreed"}).waitFor();
const matched = total => page.locator("#report").filter({hasText:total+" / 60"}).waitFor();
const shot = async name => {
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  if (process.env.CAPTURE === "0" || (!host.startsWith("http://127.0.0.1:") && !process.env.CAPTURE)) return;
  await page.screenshot({path:"../materials/"+name+".png",fullPage:true});
};
try {
 await page.goto(host);
 await matched(60);
 await shot("Planner");
 await page.click("#live");
 await page.waitForSelector("#begin");
 assert.equal(await page.locator("#choices input:checked").count(),2);
 assert(requests.every(r => new URL(r.url()).origin === host));
 await page.click("#begin");
 await agreed();
 assert.equal(new Set(page.frames().map(f=>new URL(f.url()).origin)).size,3);
 assert.equal(await page.locator(".stop").count(),3);
 assert.match(await page.innerText("#exchange"),/Eastside Kitchen countered with 24/);
 const pantry = page.frameLocator("iframe").first(), kitchen = page.frameLocator("iframe").last();
 const set = async (frame,n,total) => {
   await frame.locator('[data-n="'+n+'"]').click();
   await matched(total);
   await agreed();
 };
 await set(pantry,36,60);
 await page.click("#proof summary");
 const download = page.waitForEvent("download");
 await page.click("#proof button");
 const result = JSON.parse(await readFile(await (await download).path(),"utf8"));
 assert.deepEqual(result.evidence.peers.map(p=>[p.network,p.requested,p.offered,p.privateFields]).sort(),
  [["intake",60,36,0],["kitchen",60,24,0]]);
 console.log(result.evidence);
 await shot("Two-receivers");
 await set(pantry,0,56);
 assert.equal(await page.locator("#earlier").count(),0);
 await shot("Closure");
 await set(kitchen,18,44);
 await set(kitchen,0,32);
 await set(kitchen,30,56);
 await set(pantry,36,60);
 await page.fill("#when","17:55");
 await page.waitForSelector("#earlier");
 await agreed();
 await shot("Recovery");
 await page.click("#earlier");
 await matched(60);
 await agreed();
 assert.equal(await page.inputValue("#when"),"17:48");
 await page.setViewportSize({width:375,height:812});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.fill("#qty","7");
 await page.locator("#report").filter({hasText:"7 / 7"}).waitFor();
 await agreed();
 assert.equal(await page.locator("#proof p").filter({hasText:"7 requested · 7 offered"}).count(),2);
 await page.click("#disconnect");
 await page.waitForSelector("#trace");
 assert.equal(await page.locator("iframe").count(),0);
 await page.click("#network");
 await page.selectOption("#slot","1");
 await page.waitForFunction(()=>document.querySelector("#url").value.endsWith("/kitchen"));
 page.once("dialog",d=>d.dismiss());
 await page.click("#load");
 await page.locator("#error").filter({hasText:"declined"}).waitFor();
 page.once("dialog",d=>d.accept());
 await page.click("#load");
 await page.locator("#proof summary").filter({hasText:"1 peer call"}).waitFor();
 assert.match(await page.innerText("#options"),/24 packs.*Snapshot/);
 await page.click("#audit summary");
 await page.click("#diagnose");
 await page.locator("#checks").filter({hasText:"Local receiver fixture"}).waitFor();
 assert(!/FAIL/.test(await page.innerText("#checks")));
 for (const request of requests.filter(r=>new URL(r.url()).origin!==host)) {
   assert.equal(request.method(),"GET");
   assert(!request.headers().authorization);
 }
 const sheet = page.waitForEvent("download");
 await page.click("#save");
 assert.match(await readFile(await (await sheet).path(),"utf8"),/ESTIMATE ONLY/);
 await page.click("#trace");
 await page.click("article summary");
 await page.fill("#router","https://router.example/v1");
 await page.fill("#model","test-only");
 await page.fill("#key","test-sentinel");
 let providerCalls = 0;
 await page.route("https://router.example/**", async route => {
   providerCalls++;
   const req = route.request();
   assert.equal(req.headers().authorization,"Bearer test-sentinel");
   assert(!req.postData().includes("test-sentinel"));
   assert(!req.postData().includes("evidence"));
   await route.fulfill({json:{choices:[{message:{content:"Test briefing"}}]},headers:{"Access-Control-Allow-Origin":host}});
 });
 page.once("dialog",d=>d.accept());
 await page.click("#briefing");
 await page.locator("#answer").filter({hasText:"Test briefing"}).waitFor();
 assert.equal(providerCalls,1);
 assert.equal(await page.inputValue("#key"),"");
 await page.click("#closeBtn");
 // Stream a provider tool call into the actual dispatcher, then check that
 // it read the seven-pack simulation and returned only the approved facts.
 {
   const calls = [];
   const endpoint = "https://api.openai.com/v1/chat/completions";
   await page.route("https://api.openai.com/**", async route => {
     const req = route.request();
     calls.push(req);
     const tool = {index:0, id:"call_1", type:"function", function:{name:"website_route_status",arguments:"{}"}};
     const first = calls.length === 1;
     const delta = first ? {tool_calls:[tool]} : {content:"<b>Seven packs</b>"};
     const chunk = {model:"test",choices:[{delta,finish_reason:first ? "tool_calls" : "stop"}]};
     await route.fulfill({contentType:"text/event-stream",headers:{"Access-Control-Allow-Origin":host},
       body:"data: "+JSON.stringify(chunk)+"\n\ndata: [DONE]\n\n"});
   });
   await page.fill("#ask-key","dispatcher-sentinel");
   await page.fill("#question","How many packs are assigned?");
   await page.click("#send");
   await page.locator("#reply").filter({hasText:"Seven packs"}).waitFor();
   assert.equal(await page.locator("#reply b").count(),0);
   assert.equal(calls.length,2);
   for (const req of calls) {
     assert.equal(req.url(),endpoint);
     assert.equal(req.headers().authorization,"Bearer dispatcher-sentinel");
     assert(!req.postData().includes("dispatcher-sentinel"));
     assert.equal(req.postDataJSON().model,await page.inputValue("#ask-model"));
   }
   const tools = calls[0].postDataJSON().tools.map(t=>t.function.name);
   assert(tools.includes("website_route_status") && !tools.includes("website_snapshot"));
   const message = calls[1].postDataJSON().messages.at(-1);
   assert.equal(message.tool_call_id,"call_1");
   const facts = JSON.parse(message.content);
   assert.equal(facts.assigned,7);
   assert.equal(facts.remaining,0);
   assert(!facts.evidence && !facts.log && !facts.privateContext);
   await page.click("#clear-key");
   assert.equal(await page.inputValue("#ask-key"),"");
   assert.equal(await page.innerText("#reply"),"");
   assert(!await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes("dispatcher-sentinel")));
   assert(requests.filter(r=>r.url()!==endpoint).every(r=>!JSON.stringify(r.headers()).includes("dispatcher-sentinel")));
   console.log("PASS Chrome: dispatcher read current route, streamed tool response, isolated and cleared key");
 }
 const failedOrigin = result.evidence.peers.find(p=>p.network==="kitchen").origin;
 await page.route(failedOrigin+"/kitchen.json",route=>route.abort());
 await page.click("#live");
 await page.click("#begin");
 await page.locator("#failure").filter({hasText:"Connection failed"}).waitFor();
 assert.equal(await page.locator("iframe").count(),0);
 await page.locator("#choices input").last().uncheck();
 await page.click("#begin");
 await agreed();
 assert.equal(await page.locator("iframe").count(),1);
 await page.fill("#qty","0");
 await page.locator("#status").filter({hasText:"Paused"}).waitFor();
 assert.equal(await page.locator("#save").count(),0);
 assert(!await page.locator("#proof").isVisible());
 assert(requests.filter(r=>!r.url().startsWith("https://router.example/")).every(r=>
    !JSON.stringify(r.headers()).includes("test-sentinel") && !r.url().includes("test-sentinel")));
 assert.deepEqual(errors,[]);
 console.log("PASS Chrome: consent, offers, reserve, closure, recovery, small donation, mobile, snapshot, trace and diagnostics");
} catch(e) {
 console.error(errors,await page.locator("body").innerText().then(t=>t.slice(-1300)));
 throw e;
} finally {await browser.close()}
