import type { Machine } from "@opendesk/protocol";
import { DitherCanvas, Menu, type MenuEntry, Panel, Status } from "@opendesk/ui";
import { Ellipsis, Info, Pencil, Trash2, Unplug } from "lucide-react";
import { presence } from "../../lib/presence.ts";
import { ConnectAction } from "./connect-action.tsx";

export type MachineTask = "rename" | "details" | "disconnect" | "remove";

type MachineCardProps = {
  machine: Machine;
  authorized: boolean;
  onPick: (task: MachineTask) => void;
};

export function MachineCard({ machine, authorized, onPick }: MachineCardProps) {
  const disconnect: MenuEntry = {
    label: "Disconnect everyone",
    icon: <Unplug size={16} />,
    onSelect: () => onPick("disconnect"),
  };
  const items: MenuEntry[] = [
    { label: "Rename", icon: <Pencil size={16} />, onSelect: () => onPick("rename") },
    { label: "Details", icon: <Info size={16} />, onSelect: () => onPick("details") },
    ...(machine.online ? [disconnect] : []),
    "separator",
    {
      label: "Remove",
      icon: <Trash2 size={16} />,
      tone: "danger",
      onSelect: () => onPick("remove"),
    },
  ];

  return (
    <li className="machine" data-offline={!machine.online || undefined}>
      <Panel>
        <DitherCanvas scene="desk" seed={machine.id} still={!machine.online} className="scene" />
        <div className="machine-bar">
          <div className="machine-name">
            <h2>{machine.name}</h2>
            <Status tone={machine.online ? "ok" : "idle"}>{presence(machine)}</Status>
          </div>
          <div className="machine-actions">
            <ConnectAction
              machine={machine}
              authorized={authorized}
              style={{ variant: "primary", size: "lg" }}
            />
            <Menu
              label={`More for ${machine.name}`}
              items={items}
              trigger={<Ellipsis size={18} aria-hidden="true" />}
              align="end"
              variant="ghost"
              size="lg"
              iconOnly
            />
          </div>
        </div>
      </Panel>
    </li>
  );
}
