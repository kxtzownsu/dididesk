import { describe, expect, test } from "bun:test";
import { type Action, type Attempts, INITIAL, laneState, reduce } from "../src/routes/attempts.ts";

function after(actions: Action[], from: Attempts = INITIAL): Attempts {
  return actions.reduce(reduce, from);
}

const SETTLE: Action = { type: "settle" };
const knockOut = (route: "cloudflare" | "coturn" | "direct"): Action => ({
  type: "set-working",
  route,
  working: false,
});

describe("route attempts", () => {
  test("a dropped route is tried again before the next one takes over", () => {
    const dropped = after([knockOut("cloudflare")]);
    expect(dropped.phase).toMatchObject({ kind: "trying", route: "cloudflare" });
    const next = after([SETTLE], dropped);
    expect(next.phase).toMatchObject({ kind: "trying", route: "coturn" });
    expect(laneState(next, "cloudflare")).toBe("unanswered");
    expect(after([SETTLE], next).phase).toEqual({ kind: "connected", route: "coturn" });
  });

  test("the route that worked last is tried first", () => {
    const onDirect = after([knockOut("cloudflare"), knockOut("coturn"), SETTLE, SETTLE, SETTLE]);
    expect(onDirect.phase).toEqual({ kind: "connected", route: "direct" });
    const restored = after(
      [{ type: "set-working", route: "cloudflare", working: true }, knockOut("direct")],
      onDirect,
    );
    expect(restored.phase).toMatchObject({ kind: "trying", route: "direct" });
    expect(after([SETTLE], restored).phase).toMatchObject({ route: "cloudflare" });
  });

  test("a route that isn't in use can go without touching the connection", () => {
    const changed = after([knockOut("direct")]);
    expect(changed.phase).toEqual({ kind: "connected", route: "cloudflare" });
    expect(laneState(changed, "direct")).toBe("off");
  });

  test("fails when nothing answers and starts over when a route returns", () => {
    const failed = after([
      knockOut("cloudflare"),
      knockOut("coturn"),
      knockOut("direct"),
      SETTLE,
      SETTLE,
      SETTLE,
    ]);
    expect(failed.phase).toEqual({ kind: "failed" });
    const back = after([{ type: "set-working", route: "coturn", working: true }], failed);
    expect(after([SETTLE, SETTLE], back).phase).toEqual({ kind: "connected", route: "coturn" });
  });

  test("the server's order decides which route goes first", () => {
    const direct = after([{ type: "set-order", order: "direct-first" }, SETTLE]);
    expect(direct.phase).toEqual({ kind: "connected", route: "direct" });
  });
});
