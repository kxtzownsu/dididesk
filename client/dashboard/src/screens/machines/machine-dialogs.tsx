import type { Machine } from "@dididesk/protocol";
import { Button, CopyButton, Dialog, Field, Input } from "@dididesk/ui";
import { type SyntheticEvent, useId } from "react";
import { endSessions, removeMachine, renameMachine } from "../../api/machines.ts";
import { ErrorNotice } from "../../components/notice.tsx";
import { PLATFORM_NAMES } from "../../lib/format.ts";
import { formText } from "../../lib/form-text.ts";
import { useTask } from "../../lib/use-task.ts";
import { forgetMachine } from "../../sdk.ts";

type DialogProps = { machine: Machine; onClose: () => void; onDone: () => Promise<void> };

export function RenameDialog({ machine, onClose, onDone }: DialogProps) {
  const task = useTask();
  const formId = useId();

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = formText(new FormData(event.currentTarget), "name").trim();
    if (!name) {
      task.fail("Give the machine a name.");
      return;
    }
    void task.run(async () => {
      await renameMachine(machine.id, name);
      await onDone();
      onClose();
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Rename ${machine.name}`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={formId} loading={task.pending}>
            Save name
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit}>
        <Field label="Name" error={task.error}>
          <Input name="name" defaultValue={machine.name} maxLength={64} autoComplete="off" />
        </Field>
      </form>
    </Dialog>
  );
}

export function RemoveDialog({
  machine,
  userId,
  onClose,
  onDone,
}: DialogProps & { userId: string }) {
  const task = useTask();
  return (
    <Dialog
      open
      onClose={onClose}
      role="alertdialog"
      title={`Remove ${machine.name}?`}
      description="It disappears from your account and can't be reached through this server. To use it again, pair it again."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={task.pending}
            onClick={() =>
              void task.run(async () => {
                await removeMachine(machine.id);
                await forgetMachine(userId, machine.id);
                onClose();
                await onDone();
              })
            }
          >
            Remove machine
          </Button>
        </>
      }
    >
      {task.error ? <ErrorNotice message={task.error} /> : null}
    </Dialog>
  );
}

function CopiedFact({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>
        <code title={value}>{value}</code>
        <CopyButton value={value} label={`Copy ${term.toLowerCase()}`} variant="ghost" iconOnly />
      </dd>
    </div>
  );
}

export function DetailsDialog({ machine, onClose }: Pick<DialogProps, "machine" | "onClose">) {
  return (
    <Dialog
      open
      onClose={onClose}
      title={machine.name}
      actions={<Button onClick={onClose}>Done</Button>}
    >
      <dl className="facts">
        <div>
          <dt>System</dt>
          <dd>{PLATFORM_NAMES[machine.platform]}</dd>
        </div>
        <CopiedFact term="Machine ID" value={machine.id} />
        <CopiedFact term="Host key" value={machine.hostKey} />
      </dl>
    </Dialog>
  );
}

export function DisconnectDialog({ machine, onClose }: Pick<DialogProps, "machine" | "onClose">) {
  const task = useTask();
  return (
    <Dialog
      open
      onClose={onClose}
      role="alertdialog"
      title={`Disconnect everyone from ${machine.name}?`}
      description="Every session running on it ends now. Nobody's access is removed."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={task.pending}
            onClick={() =>
              void task.run(async () => {
                await endSessions(machine.id);
                onClose();
              })
            }
          >
            Disconnect everyone
          </Button>
        </>
      }
    >
      {task.error ? <ErrorNotice message={task.error} /> : null}
    </Dialog>
  );
}
