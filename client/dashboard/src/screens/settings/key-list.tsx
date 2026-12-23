import { Button, Dialog } from "@opendesk/ui";
import { useState } from "react";
import { ErrorNotice } from "../../components/notice.tsx";
import { formatDate } from "../../lib/format.ts";
import { useTask } from "../../lib/use-task.ts";

export type KeyEntry = {
  key: string;
  name: string;
  fingerprint: string;
  createdAt: number;
  current?: boolean;
};

type KeyListProps = {
  entries: KeyEntry[];
  removeWarning: (entry: KeyEntry) => string;
  onRemove: (entry: KeyEntry) => Promise<void>;
};

type RemovalProps = Pick<KeyListProps, "removeWarning" | "onRemove"> & {
  entry: KeyEntry;
  onClose: () => void;
};

function Removal({ entry, removeWarning, onRemove, onClose }: RemovalProps) {
  const task = useTask();
  return (
    <Dialog
      open
      onClose={onClose}
      role="alertdialog"
      title={`Remove ${entry.name}?`}
      description={removeWarning(entry)}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={task.pending}
            onClick={() =>
              void task.run(async () => {
                await onRemove(entry);
                onClose();
              })
            }
          >
            Remove
          </Button>
        </>
      }
    >
      {task.error ? <ErrorNotice message={task.error} /> : null}
    </Dialog>
  );
}

export function KeyList({ entries, removeWarning, onRemove }: KeyListProps) {
  const [removing, setRemoving] = useState<KeyEntry | null>(null);

  return (
    <>
      <ul className="rows">
        {entries.map((entry) => (
          <li key={entry.key}>
            <div className="row-main">
              <p className="row-title">{entry.name}</p>
              <div className="row-facts">
                {entry.current ? <span className="current">This browser</span> : null}
                <span>Added {formatDate(entry.createdAt)}</span>
                <span>
                  Fingerprint <code>{entry.fingerprint}</code>
                </span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Remove ${entry.name}`}
              onClick={() => setRemoving(entry)}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {removing ? (
        <Removal
          entry={removing}
          removeWarning={removeWarning}
          onRemove={onRemove}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}
