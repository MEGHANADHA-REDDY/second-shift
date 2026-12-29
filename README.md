# Second Shift

**When food is left over, the web gets to work.**

A bakery has 60 bread packs at closing time. The nearest pantry can take 36. Can a volunteer deliver the other 24 before the next kitchen closes?

[Try the planner](https://secondshift-rescue.pages.dev/) · [Explore the receiver SDK](https://secondshift-rescue.pages.dev/sdk) · [Read the network](https://secondshift-rescue.pages.dev/rescue.json)

Second Shift is a food rescue simulation for the Open Agentic Web Challenge. A browser loads the receiving sites you approve, requests offers and checks whether the driver can finish unloading at every stop. No API key or account is needed.

![The live planner splits 60 packs between Willow Pantry and Eastside Kitchen, with the route and both peer calls visible.](docs/two-receivers.png)

## Try a disruption

1. Open the [planner](https://secondshift-rescue.pages.dev/), select **Live receivers** and approve both sites. Leave the donation at 60 packs and departure at 5:30 PM.
2. In the embedded Willow panel, select **36 packs**. Eastside has 30 spaces and holds six for walk-ins. The route places 36 and 24 packs in 25 minutes.
3. Select **Close** at Willow. Harbor House can take 32 and Eastside can take 24. Four packs stay at pickup.
4. Restore Willow to **36 packs** and set departure to **5:55 PM**. Select **Try 5:48 PM** to see how an earlier departure restores the full match.
5. Expand **Execution trace** to inspect the calls and download the route evidence as JSON.

## Ask about the route

In **Ask the dispatcher**, enter your own OpenAI API key and ask “Would leaving earlier help?” The dispatcher can call `website_route_status` to read the displayed simulation. Each question starts a separate session. A new plan clears the answer. Use **Clear key** when finished.

Sending a question shares agent instructions, the question and selected route facts with OpenAI and can incur charges. The optional dispatcher cannot book deliveries or request new offers. The route solver, receiver demo and evidence export work without a key.

Each embedded receiver has its own session. Changing a separate tab has no effect on the planner.

## How the agents work

| Website | Responsibility | Public graph |
| --- | --- | --- |
| [Second Shift](https://secondshift-rescue.pages.dev/) | Dispatcher asks Intake for verified offers, Navigator for a route and Recovery for an earlier departure when needed. | [rescue.json](https://secondshift-rescue.pages.dev/rescue.json) |
| [Willow Pantry](https://secondshift-willow.pages.dev/) | Offers available pantry space up to the proposed count. | [intake.json](https://secondshift-willow.pages.dev/intake.json) |
| [Eastside Kitchen](https://secondshift-eastside.pages.dev/) | Deducts space reserved for walk-ins before making an offer. | [kitchen.json](https://secondshift-eastside.pages.dev/kitchen.json) |

The [manifest](https://secondshift-rescue.pages.dev/agent-manifest.json) and [named links](https://secondshift-rescue.pages.dev/links.json) describe the networks. The [browser runtime](second/dist/runtime.js) uses nsDeploy with a deterministic tool-call adapter. It validates each approved receiver graph and executes it in a browser session. Live receiver frames exchange quantities through origin-checked messages. Harbor House is a local estimate.

Navigator checks ordered stop combinations, maximizing matched packs and then minimizing trip duration. The optional AI driver briefing is separate from planning. See the [implementation notes](second/README.md) and [interoperability review](AUDIT.md) for assumptions, privacy boundaries and test coverage.

## Run locally

With Python 3.10 or newer, run these commands or double-click **Start-Windows.bat** after cloning.

```sh
git clone https://github.com/MEGHANADHA-REDDY/second-shift.git
cd second-shift
python start.py
```

Open [the local planner](http://127.0.0.1:8730/). The launcher also starts Willow on port 8731 and Eastside on 8732. Press Ctrl+C to stop all three. Run `python release.py` to generate the downloadable ZIPs for local use.

## Test and deploy

[Setup, Chrome tests and three-site deployment](START-HERE.md) · [Receiver starter ZIP](https://secondshift-rescue.pages.dev/receiver.zip)

The sample sites, travel times and capacities are fictional. An acknowledgment records a simulated allocation. There is no shared inventory, real booking, food safety check or live traffic data.

## License

[Apache-2.0](LICENSE). The bundled [nsDeploy](https://github.com/cognizant-ai-lab/nsdeploy) runtime retains its [license](second/dist/engine/LICENSE.txt). Local changes expose Session for approved receiver graphs, enable listed read-only website tools and block credentialed redirects.
