import { MoveHorizontal, Scan } from "lucide-react";
import { useState } from "react";
import { Panel, Segmented, Switch } from "../../src";
import { Row, Section } from "../section";

export function Forms() {
  const [fit, setFit] = useState<"fit" | "actual" | "fill">("fit");
  return (
    <Section title="Forms">
      <Panel>
        <Row label="Switch">
          <div className="gallery-wide">
            <Switch label="Share sound" description="Plays the computer's audio here." />
          </div>
          <div className="gallery-wide">
            <Switch label="Share clipboard" defaultChecked />
          </div>
          <div className="gallery-wide">
            <Switch label="Start at login" disabled />
          </div>
          <div className="gallery-wide">
            <Switch label="Encrypt" description="Always on." disabled defaultChecked />
          </div>
        </Row>
        <Row label="Segmented">
          <Segmented
            label="Scaling"
            value={fit}
            onChange={setFit}
            options={[
              { value: "fit", label: "Fit", icon: <Scan size={14} aria-hidden="true" /> },
              { value: "actual", label: "Actual size" },
              {
                value: "fill",
                label: "Fill",
                icon: <MoveHorizontal size={14} aria-hidden="true" />,
              },
            ]}
          />
          <Segmented
            label="One option off"
            value="all"
            onChange={() => undefined}
            options={[
              { value: "all", label: "All" },
              { value: "shared", label: "Shared", disabled: true },
            ]}
          />
        </Row>
      </Panel>
    </Section>
  );
}
