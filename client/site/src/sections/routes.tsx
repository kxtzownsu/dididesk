import { Island } from "../components/island.tsx";
import { Section } from "../components/section.tsx";

export function Routes() {
  return (
    <Section
      id="routes"
      title="If one route is blocked, it takes the next"
      lead="Your browser tries each route in turn, and remembers the last one that worked for each computer. Knock one out to see what happens."
    >
      <Island name="routes" id="route-board" />
    </Section>
  );
}
