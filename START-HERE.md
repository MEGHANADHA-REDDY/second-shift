# Second Shift release guide

## Run the full demo

Use Python 3.10 or later. Double-click Start-Windows.bat or run the following from the project root.

    python start.py

Open http://127.0.0.1:8730 and click Live receivers. Approve both sites. Willow is served on port 8731 and Eastside on 8732. Change capacity inside the planner's embedded panels. Separate tabs do not share inventory. Keep the terminal open and press Ctrl+C when done. The optional SHIFT_PORT environment variable changes the first of three consecutive ports.

For a two-stop plan select 36 in Willow and leave Eastside at 30 total. Close Willow to leave four packs unplaced. Restore 36 and change departure to 5:55 PM to see the 5:48 PM suggestion. Use the decision log for checks and the execution trace for peer evidence.

## Verify

Install Node 24 or newer, Google Chrome and Python. Set CHROME_PATH if Chrome is outside the default Windows location. From the project root run

    cd second
    npm install --no-save jsdom@26 playwright-core
    node test.mjs
    node session.mjs
    cd ..
    python browser_test.py

The browser test serves all three sites at 18730–18732, runs headless Chrome and saves four PNGs to materials. Set CAPTURE=0 to skip screenshots. Playwright creates the folder on demand. The dispatcher and briefing tests use synthetic keys and intercepted endpoints.

For the official Stage 1 check, clone the [organizers' repository](https://github.com/cognizant-ai-labs/agentic-web) and run the following command from that repository after publishing the planner.

    node conformance/check_site.mjs https://secondshift-rescue.pages.dev/

See the [checker documentation](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) for local previews and provider testing. Without CONFORMANCE_OPENAI_API_KEY the scripted model test runs and the real provider request is skipped. Never put a key in the deployment files.

## Release three HTTPS sites

1. Obtain three separate HTTPS origins you control. Use the web root of each origin. The existing planner and Willow origins can be reused if you have publishing rights. Eastside needs its own origin. The .invalid value in the source is an intentionally inactive placeholder. Do not deploy raw dist folders expecting a third live site.
2. On Windows, double-click Build-Deployment.bat and enter the three origins. Press Enter to reuse the current planner and Willow hosts. Eastside requires a new host. For the command line, run the example below with the three real lowercase origins in the order shown, without trailing slashes. Run python release.py without arguments to rebuild the local source and SDK downloads after changes.

       python release.py https://planner.example https://willow.example https://kitchen.example

3. Publish the extracted contents of release/willow.zip and release/eastside.zip to their respective static hosts, then release/second.zip to the planner. Do not deploy the whole workspace. Each ZIP contains a root index.html and a _headers file for hosts supporting that format. For other hosts, configure equivalent response headers. Allow public GET with CORS for the manifests, graphs and links. Serve JS and MJS as JavaScript and JSON as application/json. Allow the planner origin to embed both receivers. Avoid conflicting X-Frame-Options, login screens or redirects.
4. In PowerShell, run the same functional browser suite on your own staging or public demo by setting the actual URL below. CAPTURE replaces the four local screenshots with captures from that host. The suite changes only simulated browser state and intercepts the test provider. An intentional blocked graph request tests the failure path.

       Set-Location second
       $env:PLANNER = 'https://planner.example'
       $env:CAPTURE = '1'
       node browser.mjs

5. Verify the public URLs, source archive and SDK from a signed-out browser. See the [interoperability review](AUDIT.md) for the scope of the checks.

## Project layout

- second/dist contains the planner and vendored browser engine. See [technical notes](second/README.md).
- willow/dist and eastside/dist are standalone receiver websites.
- release.py builds reproducible file sets from an explicit source list. It does not upload anything. Rebuild before publication. The downloadable source omits generated ZIPs, hosting IDs, dependencies, credentials and submission drafts.
