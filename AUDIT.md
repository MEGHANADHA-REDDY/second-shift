# Second Shift compliance review

Reviewed December 25, 2026. Public deployment verified December 29, 2026. This is a project self-assessment. No official certification is claimed.

The [rules](https://cognizant-agenticweb.devpost.com/rules) refer to the specification at the opening of submissions on November 11, 2026 at 8 PM Pacific. The [opening revision, Profile 0.2](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md) predates the [November 18 Profile 0.3 revision](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The assessment follows the opening revision's section 6 checks and reviews the later publication, consent and privacy guidance.

| Check | Evidence and status |
|---|---|
| Publish a declarative multi-agent graph and manifest over HTTPS | Four planner agents, two independent receiver sites, three manifests, links and graphs. Public HTTPS passed. The planner loaded both named graphs with CORS, embedded both sites and received their offers. Public runtime, graphs and downloads matched the built bundles. |
| Run the graph in a browser with default inference | Chrome ran nsDeploy with the declared local deterministic adapter. It requires no key. The optional model interface is for briefings only. Mocked browser and Node tests exercised that path. Real provider behavior, streaming and general-purpose LLM routing were not verified. |
| Internal delegation and grounded action | Dispatcher, Intake, Navigator and conditional Recovery execute via nsDeploy. Intake reads checkbox state through the registered read-only snapshot action. The project needs no external MCP server. |
| Exact-name composition after approval | No receiver request before consent in the Chrome test. Both approved networks ran through Session.invoke with normal tool results at separate origins. A seven-pack request returned two seven-pack offers. A missing name, incompatible graph or unexpected origin fails closed. |
| Router and key isolation | Changing the peer router to a synthetic origin does not change the caller model. A browser test sent a synthetic key to an intercepted provider only, cleared the input and checked peer requests. The key is never passed to routing or the receiver. |
| Private context | A synthetic private note was excluded. Remote call spans recorded zero forwarded fields. The JSON export includes selected route and call facts, never raw private data. |
| Visible rejection and limits | The Decision log exercises invalid front agents, graph and composition cycles, route and peer budgets, consent rejection and invalid senders. Chrome additionally exercised refused contact, invalid quantity and a blocked receiver with single-site recovery. |
| Submission materials | Four public Chrome captures, narration, description, license, public source download and SDK verified. The personal video, eligibility review and Devpost entry remain with the entrant. |

## Important scope

The project implements a constrained receiver protocol. It can run compatible publishers under different network and front-agent names. It does not interpret arbitrary third-party instructions, follow redirects, import peer executable bundles or act as a general agent host. The planner requires its own deterministic adapter. Generic interchange with unrelated runtimes and full profile conformance remain unproven. The iframe channel is an extension for session-specific counts. It does not create external commitments.

## Reproducible acceptance scenarios

At 17:30 with 60 packs, 36 at Willow and 30 gross at Eastside, the route matches 60 in 25 minutes. Eastside reserves six. Closing Willow gives 56. Changing Eastside to 18 gross gives 44. Closing both gives 32, all at the local fallback. With both restored, leaving at 17:55 gives 56 and trying 17:48 restores 60. Every number is simulated.

Follow [the release guide](START-HERE.md) for the verification commands. After publication test the signed-out site including HTTPS, CORS, iframe embedding, downloadable source and SDK, mobile layout and the personal video. Keep the deployment stable during judging.
