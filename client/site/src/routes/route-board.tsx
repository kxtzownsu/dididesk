import { Inset, Panel, Segmented, Status, type StatusTone, Switch } from "@dididesk/ui";
import { AppWindow, Monitor } from "lucide-react";
import { useEffect, useReducer } from "react";
import {
  type Attempts,
  INITIAL,
  type LaneState,
  laneState,
  reduce,
  type Route,
  type RouteOrder,
  ROUTES,
} from "./attempts.ts";

const ANSWER_MS = 700;
const TIMEOUT_MS = 1500;

const LANES: Record<Route, { name: string; phrase: string; detail: string }> = {
  cloudflare: {
    name: "Cloudflare relay",
    phrase: "the Cloudflare relay",
    detail: "Passes traffic through Cloudflare's network.",
  },
  coturn: {
    name: "Your coturn server",
    phrase: "your coturn server",
    detail: "The same job, on a machine and domain you own.",
  },
  direct: {
    name: "Direct",
    phrase: "a direct connection",
    detail: "No server in between, when both networks allow it.",
  },
};

const LANE_STATUS: Record<LaneState, { tone: StatusTone; word: string }> = {
  connected: { tone: "ok", word: "Connected" },
  trying: { tone: "busy", word: "Trying" },
  unanswered: { tone: "bad", word: "No answer" },
  off: { tone: "idle", word: "Knocked out" },
  ready: { tone: "idle", word: "Standing by" },
};

const ORDER_OPTIONS = [
  { value: "relays-first", label: "Relays first" },
  { value: "direct-first", label: "Direct first" },
] as const;

const ORDER_NOTES: Record<RouteOrder, string> = {
  "relays-first":
    "Relays get through strict networks and keep your browser's address from the other computer. The cost is a longer path.",
  "direct-first":
    "A direct path is shorter and uses no relay traffic, but the two sides see each other's address.",
};

function summary({ phase, unanswered }: Attempts): { tone: StatusTone; text: string } {
  switch (phase.kind) {
    case "connected":
      return { tone: "ok", text: `Connected through ${LANES[phase.route].phrase}` };
    case "trying":
      return {
        tone: "busy",
        text: `${unanswered.length > 0 ? "No answer. Trying" : "Trying"} ${LANES[phase.route].phrase}`,
      };
    case "failed":
      return { tone: "bad", text: "No route left. Turn one back on to connect." };
  }
}

type LaneProps = {
  route: Route;
  attempts: Attempts;
  onWorkingChange: (working: boolean) => void;
};

function Lane({ route, attempts, onWorkingChange }: LaneProps) {
  const { name, detail } = LANES[route];
  const state = laneState(attempts, route);
  const working = attempts.working[route];
  const { tone, word } = LANE_STATUS[state];
  return (
    <li className="lane" data-state={state} data-working={working} data-route={route}>
      <span className="lane-track" aria-hidden="true" />
      <Inset raised className="lane-stop">
        <Switch label={name} checked={working} onCheckedChange={onWorkingChange} />
        <p className="lane-detail">{detail}</p>
        <Status tone={tone}>{word}</Status>
      </Inset>
      <span className="lane-track" aria-hidden="true" />
    </li>
  );
}

export function RouteBoard() {
  const [attempts, dispatch] = useReducer(reduce, INITIAL);
  const { phase, working } = attempts;
  const tryingRoute = phase.kind === "trying" ? phase.route : null;
  const answers = tryingRoute !== null && working[tryingRoute];

  useEffect(() => {
    if (tryingRoute === null) return;
    const timer = setTimeout(() => dispatch({ type: "settle" }), answers ? ANSWER_MS : TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [tryingRoute, answers]);

  const { tone, text } = summary(attempts);
  return (
    <Panel as="div" className="route-board" data-phase={phase.kind}>
      <header className="route-board-header">
        <Status tone={tone} role="status" className="route-board-summary">
          {text}
        </Status>
        <Segmented
          label="Order of routes"
          options={ORDER_OPTIONS}
          value={attempts.order}
          onChange={(order) => dispatch({ type: "set-order", order })}
        />
      </header>
      <div className="route-map">
        <div className="route-end">
          <AppWindow aria-hidden="true" />
          Your browser
        </div>
        <ul className="lanes">
          {ROUTES.map((route) => (
            <Lane
              key={route}
              route={route}
              attempts={attempts}
              onWorkingChange={(next) => dispatch({ type: "set-working", route, working: next })}
            />
          ))}
        </ul>
        <div className="route-end">
          <Monitor aria-hidden="true" />
          Your computer
        </div>
      </div>
      <p className="route-board-note">{ORDER_NOTES[attempts.order]}</p>
    </Panel>
  );
}
