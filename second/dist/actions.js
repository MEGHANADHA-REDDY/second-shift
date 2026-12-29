export function registerActions(actions) {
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
