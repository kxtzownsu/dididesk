import { Gauge, Laptop, MonitorUp } from "lucide-react";
import {
  Button,
  DitherCanvas,
  DitherThumb,
  DotBars,
  DotMeter,
  Figure,
  Inset,
  Panel,
  PanelHeader,
  Status,
} from "../../src";
import { LATENCY, MACHINES } from "../sample-data";
import { Section } from "../section";

export function Panels() {
  return (
    <Section title="In use">
      <div className="gallery-columns">
        <Panel>
          <PanelHeader
            icon={<MonitorUp />}
            title="Studio Mac"
            description="macOS, two displays"
            actions={
              <>
                <Status tone="ok">Ready</Status>
                <Button variant="primary" size="sm">
                  Connect
                </Button>
              </>
            }
          />
          <Inset className="gallery-scene">
            <DitherCanvas scene="desk" seed="mch_01" />
          </Inset>
          <div className="gallery-stats">
            <Inset raised>
              <p>Delay</p>
              <Figure value="24" unit="ms" />
              <DotMeter label="Delay" value={24} max={100} />
            </Inset>
            <Inset raised>
              <p>Frames</p>
              <Figure value="60" unit="fps" />
              <DotMeter label="Frames" value={60} max={60} />
            </Inset>
            <Inset raised>
              <p>Bandwidth</p>
              <Figure value="8.2" unit="Mbit/s" />
              <DotMeter label="Bandwidth" value={8.2} max={30} />
            </Inset>
          </div>
        </Panel>
        <Panel>
          <PanelHeader icon={<Laptop />} title="Your computers" />
          <ul className="gallery-machines">
            {MACHINES.map((machine) => (
              <li key={machine.id}>
                <DitherThumb seed={machine.id} />
                <div>
                  <p>{machine.name}</p>
                  <p className="gallery-dim">{machine.place}</p>
                </div>
                <Status tone={machine.tone}>{machine.word}</Status>
              </li>
            ))}
          </ul>
          <PanelHeader icon={<Gauge />} title="Delay" headingLevel={3} />
          <DotBars label="Delay" values={LATENCY} formatValue={(value) => `${value} ms`} />
        </Panel>
      </div>
    </Section>
  );
}
