// Share only the most recent completed simulation. Keep trace, log, URLs,
// private context and credentials outside the model's view.
let route;
const clock = m => [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, "0")).join(":");
export function setPlan(result) {
  route = result && {
    simulation: true,
    requested: result.quantity,
    assigned: result.saved,
    remaining: result.quantity - result.saved,
    departure: clock(result.minutes),
    durationMinutes: result.time,
    singleSiteMaximum: result.single,
    stops: result.path.map(({name, source, cap, units, arrival, close}) => ({
      name, source, capacity: cap, packs: units, arrival: clock(arrival),
      unloadComplete: clock(arrival + 4), closing: clock(close),
    })),
    maximumWithEarlierStart: result.recovery?.maximum ?? result.saved,
    latestImprovedDeparture: result.recovery?.departure == null ? null : clock(result.recovery.departure),
  };
}

export function registerActions(actions) {
  actions.register({
    name: "route_status",
    description: "Read the current simulated bakery route, stops, capacity, unplaced packs and earlier departure option.",
    effect: "read",
    inputSchema: {type: "object", properties: {}, additionalProperties: false},
    execute: () => route ?? {status: "No completed plan. Check the planner inputs."},
  });
  actions.register({
    name: "snapshot",
    description: "Read local receiving sites",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () =>
      [...document.querySelectorAll(".option input")].map((a, i) => ({
        id: i + 1,
        open: a.checked,
      })),
  });
}
