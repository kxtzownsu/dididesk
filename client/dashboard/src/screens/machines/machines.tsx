import type { Machine } from "@opendesk/protocol";
import { Button, buttonClass } from "@opendesk/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "../../components/link.tsx";
import { ErrorNotice, Loading } from "../../components/notice.tsx";
import { PageHeader } from "../../components/page-header.tsx";
import { useMachines } from "../../lib/machines.tsx";
import { MachineCard, type MachineTask } from "./machine-card.tsx";
import { DetailsDialog, DisconnectDialog, RemoveDialog, RenameDialog } from "./machine-dialogs.tsx";
import { NoMachines } from "./no-machines.tsx";

type OpenTask = { task: MachineTask; machine: Machine };

export function Machines({ userId }: { userId: string }) {
  const { data, error, reload } = useMachines();
  const [open, setOpen] = useState<OpenTask | null>(null);
  const close = () => setOpen(null);

  return (
    <main className="page page-single">
      <PageHeader
        title="Machines"
        actions={
          data?.machines.length ? (
            <Link href="/pair" className={buttonClass()}>
              <Plus size={16} aria-hidden="true" />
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
      {data?.machines.length === 0 ? <NoMachines /> : null}
      {data?.machines.length ? (
        <ul className="machines">
          {data.machines.map((machine) => (
            <MachineCard
              key={machine.id}
              machine={machine}
              authorized={data.authorized.has(machine.id)}
              onPick={(task) => setOpen({ task, machine })}
            />
          ))}
        </ul>
      ) : null}
      {open?.task === "details" ? <DetailsDialog machine={open.machine} onClose={close} /> : null}
      {open?.task === "disconnect" ? (
        <DisconnectDialog machine={open.machine} onClose={close} />
      ) : null}
      {open?.task === "rename" ? (
        <RenameDialog machine={open.machine} onClose={close} onDone={reload} />
      ) : null}
      {open?.task === "remove" ? (
        <RemoveDialog machine={open.machine} userId={userId} onClose={close} onDone={reload} />
      ) : null}
    </main>
  );
}
