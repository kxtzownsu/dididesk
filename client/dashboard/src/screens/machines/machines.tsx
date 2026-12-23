import type { Machine } from "@opendesk/protocol";
import type { Route } from "@opendesk/react";
import { Button, buttonClass } from "@opendesk/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "../../components/link.tsx";
import { ErrorNotice, Loading } from "../../components/notice.tsx";
import { PageHeader } from "../../components/page-header.tsx";
import { useMachines } from "../../lib/machines.tsx";
import { navigate } from "../../lib/router.ts";
import { DisconnectDialog, RemoveDialog, RenameDialog } from "./machine-dialogs.tsx";
import { MachineHero } from "./machine-hero.tsx";
import { MachineList } from "./machine-list.tsx";
import { NoMachines } from "./no-machines.tsx";
import { SideRail } from "./side-rail.tsx";

type MachinesProps = {
  userId: string;
  selectedId: string | null;
  routes: readonly Route[];
};

type Editing = { action: "disconnect" | "rename" | "remove"; machine: Machine } | null;

function selectMachine(machines: Machine[], selectedId: string | null): Machine | undefined {
  return (
    machines.find((machine) => machine.id === selectedId) ??
    machines.find((machine) => machine.online) ??
    machines[0]
  );
}

function onlineSummary(machines: Machine[]): string {
  const online = machines.filter((machine) => machine.online).length;
  return `${String(online)} of ${String(machines.length)} online`;
}

export function Machines({ userId, selectedId, routes }: MachinesProps) {
  const { data, error, reload } = useMachines();
  const [editing, setEditing] = useState<Editing>(null);
  const selected = data ? selectMachine(data.machines, selectedId) : undefined;

  return (
    <main className="page">
      <PageHeader
        title="Machines"
        summary={data?.machines.length ? onlineSummary(data.machines) : null}
        actions={
          data?.machines.length ? (
            <Link href="/pair" className={buttonClass()}>
              <Plus size={15} aria-hidden="true" />
              Pair a machine
            </Link>
          ) : null
        }
      />
      {error ? (
        <ErrorNotice
          message={error}
          action={
            <Button size="sm" onClick={() => void reload()}>
              Try again
            </Button>
          }
        />
      ) : null}
      {!data && !error ? <Loading label="Loading your machines" /> : null}
      {data ? (
        <div className="columns columns-rail">
          <div className="column">
            {selected ? (
              <>
                <MachineHero
                  machine={selected}
                  authorized={data.authorized.has(selected.id)}
                  onDisconnect={() => setEditing({ action: "disconnect", machine: selected })}
                  onRename={() => setEditing({ action: "rename", machine: selected })}
                  onRemove={() => setEditing({ action: "remove", machine: selected })}
                />
                <MachineList {...data} selectedId={selected.id} />
              </>
            ) : (
              <NoMachines />
            )}
          </div>
          <SideRail data={data} routes={routes} />
        </div>
      ) : null}
      {editing?.action === "disconnect" ? (
        <DisconnectDialog machine={editing.machine} onClose={() => setEditing(null)} />
      ) : null}
      {editing?.action === "rename" ? (
        <RenameDialog machine={editing.machine} onClose={() => setEditing(null)} onDone={reload} />
      ) : null}
      {editing?.action === "remove" ? (
        <RemoveDialog
          machine={editing.machine}
          userId={userId}
          onClose={() => setEditing(null)}
          onDone={async () => {
            navigate("/", { replace: true });
            await reload();
          }}
        />
      ) : null}
    </main>
  );
}
