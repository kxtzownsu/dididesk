import { DitherThumb, Panel, PanelHeader, Status } from "@dididesk/ui";
import { Monitor } from "lucide-react";
import { Link } from "../../components/link.tsx";
import { PLATFORM_NAMES } from "../../lib/format.ts";
import type { MachinesData } from "../../lib/machines.tsx";
import { presence } from "../../lib/presence.ts";
import { ConnectAction } from "./connect-action.tsx";

type MachineListProps = MachinesData & { selectedId: string };

export function MachineList({ machines, authorized, selectedId }: MachineListProps) {
  return (
    <Panel>
      <PanelHeader title="All machines" icon={<Monitor size={16} />} />
      <ul className="rows machine-rows">
        {machines.map((machine) => (
          <li key={machine.id} data-selected={machine.id === selectedId || undefined}>
            <DitherThumb seed={machine.id} size={44} />
            <div className="row-main">
              <Link
                href={`/machines/${machine.id}`}
                className="row-title"
                aria-current={machine.id === selectedId ? "true" : undefined}
              >
                {machine.name}
              </Link>
              <div className="row-facts">
                <Status tone={machine.online ? "ok" : "idle"}>{presence(machine)}</Status>
                <span>{PLATFORM_NAMES[machine.platform]}</span>
              </div>
            </div>
            <ConnectAction
              machine={machine}
              authorized={authorized.has(machine.id)}
              style={{ size: "sm" }}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
