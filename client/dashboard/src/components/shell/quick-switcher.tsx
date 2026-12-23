import { Dialog, DitherThumb, Input } from "@opendesk/ui";
import { Search } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { useMachines } from "../../lib/machines.tsx";
import { presence } from "../../lib/presence.ts";
import { navigate } from "../../lib/router.ts";
import { DESTINATIONS } from "./navigation.ts";

type Choice = { href: string; label: string; detail: string; seed?: string };

function SwitcherList({ onDone }: { onDone: () => void }) {
  const machines = useMachines().data?.machines ?? [];
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();

  const choices: Choice[] = [
    ...machines.map((machine) => ({
      href: machine.online ? `/connect/${machine.id}` : `/machines/${machine.id}`,
      label: machine.name,
      detail: machine.online ? "Connect" : presence(machine),
      seed: machine.id,
    })),
    ...DESTINATIONS.map(({ href, label }) => ({ href, label, detail: "Page" })),
  ];
  const words = query.toLowerCase();
  const shown = choices.filter((choice) => choice.label.toLowerCase().includes(words));
  const active = Math.min(index, shown.length - 1);

  function open(choice: Choice) {
    onDone();
    navigate(choice.href);
  }

  function steer(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setIndex((active + step + shown.length) % shown.length);
    }
    const chosen = shown[active];
    if (event.key === "Enter" && chosen) {
      event.preventDefault();
      open(chosen);
    }
  }

  return (
    <div className="switcher">
      <Input
        leading={<Search size={15} aria-hidden="true" />}
        aria-label="Search machines and pages"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
        placeholder="Machine or page"
        value={query}
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(0);
        }}
        onKeyDown={steer}
      />
      <div id={listId} role="listbox" aria-label="Results">
        {shown.map((choice, position) => (
          <button
            key={choice.href}
            id={`${listId}-${position}`}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={position === active}
            onPointerMove={() => setIndex(position)}
            onClick={() => open(choice)}
          >
            {choice.seed ? <DitherThumb seed={choice.seed} size={28} /> : null}
            <span className="nav-label">{choice.label}</span>
            <span className="detail">{choice.detail}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="detail">Nothing matches “{query}”.</p> : null}
    </div>
  );
}

export function QuickSwitcher({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Jump to">
      <SwitcherList onDone={onClose} />
    </Dialog>
  );
}
