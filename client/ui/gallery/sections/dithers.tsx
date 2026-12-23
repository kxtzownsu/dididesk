import { useState } from "react";
import { DitherCanvas, DitherThumb, Panel, Segmented, Switch } from "../../src";
import type { DitherScene } from "../../src";
import { Row, Section } from "../section";

const SCENES: DitherScene[] = ["desk", "doorway", "pointer", "horizon"];
const THUMBS = Array.from({ length: 50 }, (_, index) => `machine-${index + 1}`);

export function Dithers() {
  const [seed, setSeed] = useState("one");
  const [still, setStill] = useState(false);
  return (
    <Section title="Dithers">
      <div className="gallery-controls">
        <Segmented
          label="Seed"
          value={seed}
          onChange={setSeed}
          options={["one", "two", "three"].map((value) => ({ value, label: `Seed ${value}` }))}
        />
        <Switch label="Still" checked={still} onCheckedChange={setStill} />
      </div>
      {SCENES.map((scene) => (
        <div key={scene} className="gallery-scenes">
          <Panel className="gallery-dither gallery-dither-wide">
            <DitherCanvas scene={scene} seed={seed} still={still} focus={0.66} />
          </Panel>
          <Panel className="gallery-dither">
            <DitherCanvas scene={scene} seed={seed} still={still} label={`The ${scene} scene`} />
          </Panel>
        </div>
      ))}
      <Panel>
        <Row label="Fifty thumbs">
          {THUMBS.map((id) => (
            <DitherThumb key={id} seed={id} />
          ))}
        </Row>
        <Row label="Sizes and scenes">
          <DitherThumb seed="studio" size={32} />
          <DitherThumb seed="studio" size={44} />
          <DitherThumb seed="studio" size={64} />
          <DitherThumb seed="studio" size={96} />
          {SCENES.map((scene) => (
            <DitherThumb key={scene} seed="studio" size={96} scene={scene} />
          ))}
        </Row>
      </Panel>
    </Section>
  );
}
