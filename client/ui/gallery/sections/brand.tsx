import { Logo, Panel, Wordmark } from "../../src";
import { Row, Section } from "../section";

export function Brand() {
  return (
    <Section title="Brand">
      <Panel>
        <Row label="Logo">
          <Logo size={16} />
          <Logo size={32} />
          <Logo size={48} />
          <Logo size={96} />
        </Row>
        <Row label="Wordmark">
          <Wordmark size="sm" />
          <Wordmark />
          <Wordmark size="lg" />
        </Row>
      </Panel>
    </Section>
  );
}
