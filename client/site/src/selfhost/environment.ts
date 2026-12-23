import { type Route, ROUTES } from "../routes/attempts.ts";

const DOMAIN_SETTINGS = ["DOMAIN=desk.example.com"];

const ROUTE_SETTINGS: Record<Route, readonly string[]> = {
  cloudflare: ["TURN_KEY_ID=your-turn-key-id", "TURN_KEY_API_TOKEN=your-turn-key-token"],
  coturn: [
    "COMPOSE_PROFILES=coturn",
    "TURN_DOMAIN=turn.example.com",
    "TURN_EXTERNAL_IP=203.0.113.24",
  ],
  direct: [],
};

export function environmentLines(chosen: ReadonlySet<Route>): string[] {
  const routes = ROUTES.filter((route) => chosen.has(route));
  return [
    ...DOMAIN_SETTINGS,
    `OPENDESK_ROUTES=${routes.join(",")}`,
    ...routes.flatMap((route) => ROUTE_SETTINGS[route]),
  ];
}
