import { DotBars, DotMeter, Figure, Panel } from "../../src";
import { Row, Section } from "../section";
import { LATENCY } from "../sample-data";

export function Charts() {
  return (
    <Section title="Figures and charts">
      <Panel>
        <Row label="Figure">
          <Figure value="24" unit="ms" size="sm" />
          <Figure value="59.8" unit="fps" />
          <Figure value="1280" unit="px" size="lg" />
          <Figure value="7K4 M2P" size="xl" />
        </Row>
        <Row label="Dot bars">
          <DotBars className="gallery-wide" label="Delay" values={LATENCY} />
          <DotBars className="gallery-wide" label="One value" values={[4]} max={10} />
          <DotBars className="gallery-wide" label="No data" values={[]} />
        </Row>
        <Row label="Dot meter">
          <DotMeter className="gallery-wide" label="Empty" value={0} max={100} />
          <DotMeter className="gallery-wide" label="Barely used" value={1} max={100} />
          <DotMeter className="gallery-wide" label="Bandwidth" value={62} max={100} />
          <DotMeter className="gallery-wide" label="Good" tone="ok" value={80} max={100} />
          <DotMeter className="gallery-wide" label="Busy" tone="warn" value={86} max={100} />
          <DotMeter className="gallery-wide" label="Full" tone="bad" value={100} max={100} />
        </Row>
      </Panel>
    </Section>
  );
}
