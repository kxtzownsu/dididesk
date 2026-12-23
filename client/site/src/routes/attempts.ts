export const ROUTES = ["cloudflare", "coturn", "direct"] as const;
export type Route = (typeof ROUTES)[number];
export type RouteOrder = "relays-first" | "direct-first";

export type Phase =
  | { kind: "trying"; route: Route; waiting: readonly Route[] }
  | { kind: "connected"; route: Route }
  | { kind: "failed" };

export type Attempts = {
  order: RouteOrder;
  working: Readonly<Record<Route, boolean>>;
  lastWorked: Route | null;
  unanswered: readonly Route[];
  phase: Phase;
};

export type Action =
  | { type: "set-working"; route: Route; working: boolean }
  | { type: "set-order"; order: RouteOrder }
  | { type: "settle" };

const ORDERS: Record<RouteOrder, readonly Route[]> = {
  "relays-first": ["cloudflare", "coturn", "direct"],
  "direct-first": ["direct", "cloudflare", "coturn"],
};

export const INITIAL: Attempts = {
  order: "relays-first",
  working: { cloudflare: true, coturn: true, direct: true },
  lastWorked: "cloudflare",
  unanswered: [],
  phase: { kind: "connected", route: "cloudflare" },
};

function start(attempts: Attempts): Attempts {
  const { lastWorked, order } = attempts;
  const queue = ORDERS[order].toSorted(
    (a, b) => Number(b === lastWorked) - Number(a === lastWorked),
  );
  return next({ ...attempts, unanswered: [] }, queue);
}

function next(attempts: Attempts, queue: readonly Route[]): Attempts {
  const [route, ...waiting] = queue;
  return { ...attempts, phase: route ? { kind: "trying", route, waiting } : { kind: "failed" } };
}

function settle(attempts: Attempts): Attempts {
  const { phase, working } = attempts;
  if (phase.kind !== "trying") return attempts;
  const { route, waiting } = phase;
  if (working[route]) {
    return { ...attempts, lastWorked: route, phase: { kind: "connected", route } };
  }
  return next({ ...attempts, unanswered: [...attempts.unanswered, route] }, waiting);
}

function setWorking(attempts: Attempts, route: Route, working: boolean): Attempts {
  const changed = { ...attempts, working: { ...attempts.working, [route]: working } };
  const { phase } = attempts;
  if (working) {
    const unanswered = attempts.unanswered.filter((name) => name !== route);
    return phase.kind === "failed" ? start(changed) : { ...changed, unanswered };
  }
  return phase.kind === "connected" && phase.route === route ? start(changed) : changed;
}

export function reduce(attempts: Attempts, action: Action): Attempts {
  switch (action.type) {
    case "settle":
      return settle(attempts);
    case "set-working":
      return setWorking(attempts, action.route, action.working);
    case "set-order":
      return start({ ...attempts, order: action.order, lastWorked: null });
  }
}

export type LaneState = "connected" | "trying" | "unanswered" | "off" | "ready";

export function laneState({ phase, unanswered, working }: Attempts, route: Route): LaneState {
  if (phase.kind === "connected" && phase.route === route) return "connected";
  if (phase.kind === "trying" && phase.route === route) return "trying";
  if (unanswered.includes(route)) return "unanswered";
  return working[route] ? "ready" : "off";
}
