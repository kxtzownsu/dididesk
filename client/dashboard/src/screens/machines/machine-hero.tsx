import type { Machine } from "@dididesk/protocol";
import { Button, CopyButton, DitherCanvas, Panel, Status } from "@dididesk/ui";
import { Pencil, Trash2, Unplug } from "lucide-react";
import { PLATFORM_NAMES } from "../../lib/format.ts";
import { lastSeen, presence } from "../../lib/presence.ts";
import { ConnectAction } from "./connect-action.tsx";

type MachineHeroProps = {
  machine: Machine;
  authorized: boolean;
  onDisconnect: () => void;
  onRename: () => void;
  onRemove: () => void;
};

function CopiedFact({ term, value, label }: { term: string; value: string; label: string }) {
  return (
    <div className="fact fact-wide">
      <dt>{term}</dt>
      <dd>
        <code title={value}>{value}</code>
        <CopyButton value={value} label={label} variant="ghost" iconOnly />
      </dd>
    </div>
  );
}

export function MachineHero({
  machine,
  authorized,
  onDisconnect,
  onRename,
  onRemove,
}: MachineHeroProps) {
  return (
    <Panel className="hero" aria-label={machine.name}>
      <div className="hero-stage">
        <DitherCanvas scene="desk" seed={machine.id} focus={0.68} className="scene" />
        <div className="hero-identity">
          <Status tone={machine.online ? "ok" : "idle"}>{presence(machine)}</Status>
          <h2>{machine.name}</h2>
          <ConnectAction
            machine={machine}
            authorized={authorized}
            style={{ variant: "primary", size: "lg" }}
          />
        </div>
      </div>
      <dl className="facts">
        <div className="fact">
          <dt>System</dt>
          <dd>{PLATFORM_NAMES[machine.platform]}</dd>
        </div>
        <div className="fact">
          <dt>Last seen</dt>
          <dd>{lastSeen(machine)}</dd>
        </div>
        <div className="fact">
          <dt>This browser</dt>
          <dd>
            <Status tone={authorized ? "ok" : "warn"}>
              {authorized ? "Authorized" : "Not authorized"}
            </Status>
          </dd>
        </div>
        <CopiedFact term="Host key" value={machine.hostKey} label="Copy host key" />
        <CopiedFact term="Machine ID" value={machine.id} label="Copy machine ID" />
      </dl>
      <div className="hero-actions">
        {machine.online ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<Unplug size={14} aria-hidden="true" />}
            onClick={onDisconnect}
          >
            Disconnect everyone
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          icon={<Pencil size={14} aria-hidden="true" />}
          aria-label={`Rename ${machine.name}`}
          onClick={onRename}
        >
          Rename
        </Button>
        <Button
          variant="danger"
          size="sm"
          icon={<Trash2 size={14} aria-hidden="true" />}
          aria-label={`Remove ${machine.name}`}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
    </Panel>
  );
}
