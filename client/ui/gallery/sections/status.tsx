import { Panel, Status } from "../../src";
import { Row, Section } from "../section";

export function Statuses() {
  return (
    <Section title="State">
      <Panel>
        <Row label="Status">
          <Status tone="ok">Ready</Status>
          <Status tone="busy">Connecting</Status>
          <Status tone="idle">Asleep</Status>
          <Status tone="warn">Needs permission</Status>
          <Status tone="bad">Blocked</Status>
        </Row>
      </Panel>
    </Section>
  );
}
