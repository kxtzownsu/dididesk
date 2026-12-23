import { MoveHorizontal, Scan, Search } from "lucide-react";
import { useState } from "react";
import { CopyButton, Field, Input, Panel, Segmented, Select, Switch } from "../../src";
import { Row, Section } from "../section";

export function Forms() {
  const [fit, setFit] = useState<"fit" | "actual" | "fill">("fit");
  return (
    <Section title="Forms">
      <Panel>
        <div className="gallery-fields">
          <Field label="Computer name" hint="Shown to people you share it with.">
            <Input defaultValue="Studio Mac" />
          </Field>
          <Field label="Email">
            <Input type="email" placeholder="you@example.com" />
          </Field>
          <Field label="Pairing code" error="That code has expired. Ask for a new one.">
            <Input mono defaultValue="7K4-M2P" />
          </Field>
          <Field label="Disabled">
            <Input disabled defaultValue="Managed by your team" />
          </Field>
          <Field label="Address">
            <Input
              mono
              readOnly
              value="desk.example.com"
              trailing={<CopyButton value="desk.example.com" iconOnly variant="ghost" />}
            />
          </Field>
          <Field label="Find a computer">
            <Input type="search" leading={<Search size={16} aria-hidden="true" />} />
          </Field>
          <Field label="Quality" hint="Lower it on slow networks.">
            <Select defaultValue="auto">
              <option value="auto">Automatic</option>
              <option value="sharp">Sharp text</option>
              <option value="smooth">Smooth video</option>
            </Select>
          </Field>
          <Field label="Display" error="This display was unplugged. Pick another one.">
            <Select>
              <option>Studio Display</option>
            </Select>
          </Field>
          <Field label="Disabled select">
            <Select disabled>
              <option>Only one display</option>
            </Select>
          </Field>
        </div>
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
