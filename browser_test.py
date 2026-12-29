"""Run the real HTTP sites and Chrome in a single test lifecycle."""
import os, subprocess, threading
from contextlib import ExitStack
os.environ.setdefault('SHIFT_PORT','18730')
import start
with ExitStack() as stack:
    for i,site in enumerate(['second','willow','eastside']):
        server = stack.enter_context(start.server(start.port+i,site))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        stack.callback(server.shutdown)
    subprocess.run(['node','browser.mjs'], cwd='second', check=True, env={**os.environ,'PLANNER':start.a})
