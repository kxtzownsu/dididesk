import type { Machine } from "@opendesk/protocol";
import { Ellipsis, Info, Monitor, Pencil, Trash2, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Status } from "../../components/status.tsx";
import { presence } from "../../lib/presence.ts";
import { ConnectAction } from "./connect-action.tsx";

export type MachineTask = "rename" | "details" | "disconnect" | "remove";

type MachineRowProps = {
  machine: Machine;
  authorized: boolean;
  onPick: (task: MachineTask) => void;
};

function MachineMenu({ machine, onPick }: Omit<MachineRowProps, "authorized">) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`More for ${machine.name}`} />}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onPick("rename")}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPick("details")}>
          <Info aria-hidden="true" />
          Details
        </DropdownMenuItem>
        {machine.online ? (
          <DropdownMenuItem onClick={() => onPick("disconnect")}>
            <Unplug aria-hidden="true" />
            Disconnect everyone
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onPick("remove")}>
          <Trash2 aria-hidden="true" />
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MachineRow({ machine, authorized, onPick }: MachineRowProps) {
  return (
    <Item variant="outline" render={<li />} className="flex-nowrap gap-4 rounded-xl bg-card p-4">
      <ItemMedia className="max-sm:hidden">
        <Monitor aria-hidden="true" className="size-5 text-muted-foreground" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="block w-full truncate">
          <h2 className="truncate">{machine.name}</h2>
        </ItemTitle>
        <Status tone={machine.online ? "ok" : "idle"} className="text-xs">
          {presence(machine)}
        </Status>
      </ItemContent>
      <ItemActions>
        <ConnectAction machine={machine} authorized={authorized} />
        <MachineMenu machine={machine} onPick={onPick} />
      </ItemActions>
    </Item>
  );
}
