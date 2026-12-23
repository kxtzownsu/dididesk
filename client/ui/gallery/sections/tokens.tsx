import { Panel } from "../../src";
import { Row, Section } from "../section";

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const NEUTRALS = ["bg", "surface", "raised", "line", "line-strong", "ink-3", "ink-2", "ink"];

export function Tokens() {
  return (
    <Section title="Tokens">
      <Panel>
        <Row label="Accent">
          {STEPS.map((step) => (
            <span key={step} className="gallery-swatch" data-token={`accent-${step}`}>
              {step}
            </span>
          ))}
        </Row>
        <Row label="Neutral">
          {NEUTRALS.map((name) => (
            <span key={name} className="gallery-swatch" data-token={name}>
              {name}
            </span>
          ))}
        </Row>
        <Row label="Type">
          <p className="gallery-type-pixel">Your desk, from here</p>
          <p className="gallery-type-title">Pick up where you left off</p>
          <p>Your computer's screen, keyboard and pointer in a browser tab.</p>
          <p className="gallery-dim">Last connected yesterday</p>
          <p className="gallery-type-mono">desk.example.com 7K4-M2P</p>
        </Row>
      </Panel>
    </Section>
  );
}
