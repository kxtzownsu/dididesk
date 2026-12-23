import { Monitor, Plus, Power, RefreshCw } from "lucide-react";
import { Button, CopyButton, Panel, buttonClass } from "../../src";
import type { ButtonSize, ButtonVariant } from "../../src";
import { Row, Section } from "../section";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];
const SIZES: ButtonSize[] = ["sm", "md", "lg"];

export function Buttons() {
  return (
    <Section title="Buttons">
      <Panel>
        {VARIANTS.map((variant) => (
          <Row key={variant} label={variant}>
            {SIZES.map((size) => (
              <Button key={size} variant={variant} size={size}>
                Connect
              </Button>
            ))}
            <Button variant={variant} icon={<Monitor size={16} aria-hidden="true" />}>
              Open desktop
            </Button>
            <Button variant={variant} iconOnly icon={<Power size={16} aria-hidden="true" />}>
              Shut down
            </Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
            <Button variant={variant} loading>
              Connect
            </Button>
            <Button variant={variant} loading icon={<RefreshCw size={16} aria-hidden="true" />}>
              Restarting
            </Button>
          </Row>
        ))}
        <Row label="Link and copy">
          <a href="#buttons" className={buttonClass({ variant: "secondary" })}>
            <Plus size={16} aria-hidden="true" />
            Add a computer
          </a>
          <CopyButton value="7K4-M2P" label="Copy code" />
          <CopyButton value="7K4-M2P" label="Copy code" iconOnly variant="ghost" />
        </Row>
      </Panel>
    </Section>
  );
}
