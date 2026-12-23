import { type LucideIcon, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "../../components/confirm-dialog.tsx";
import { formatDate } from "../../lib/format.ts";

export type KeyEntry = {
  key: string;
  name: string;
  fingerprint: string;
  createdAt: number;
  current?: boolean;
};

type KeyListProps = {
  entries: KeyEntry[];
  icon: LucideIcon;
  removeWarning: (entry: KeyEntry) => string;
  onRemove: (entry: KeyEntry) => Promise<void>;
};

export function KeyList({ entries, icon: Icon, removeWarning, onRemove }: KeyListProps) {
  const [removing, setRemoving] = useState<KeyEntry | null>(null);

  return (
    <>
      <ul className="divide-y">
        {entries.map((entry) => (
          <li key={entry.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">
                <span className="truncate">{entry.name}</span>
                {entry.current ? <Badge variant="secondary">This browser</Badge> : null}
              </p>
              <p className="flex flex-wrap gap-x-3 text-muted-foreground">
                <code className="font-mono text-xs leading-5" title="Fingerprint">
                  {entry.fingerprint}
                </code>
                <span className="text-xs leading-5">Added {formatDate(entry.createdAt)}</span>
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              aria-label={`Remove ${entry.name}`}
              onClick={() => setRemoving(entry)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {removing ? (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          description={removeWarning(removing)}
          action="Remove"
          onConfirm={() => onRemove(removing)}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}
