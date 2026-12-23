import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { keepPlaced } from "../lib/place-popover";
import { buttonClass } from "./button";
import type { ButtonStyle } from "./button";
import { nextMenuIndex, typeaheadIndex } from "./menu-navigation";

export type MenuItem = {
  label: string;
  icon?: ReactNode;
  shortcut?: string | undefined;
  onSelect?: (() => void) | undefined;
  href?: string | undefined;
  checked?: boolean | undefined;
  disabled?: boolean | undefined;
  tone?: "default" | "danger" | undefined;
};

export type MenuEntry = MenuItem | "separator";

export type MenuProps = ButtonStyle & {
  label: string;
  items: readonly MenuEntry[];
  trigger?: ReactNode;
  align?: "start" | "end" | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
};

const TYPEAHEAD_RESET_MS = 600;

export function Menu({
  label,
  items,
  trigger,
  align = "start",
  disabled = false,
  variant,
  size,
  iconOnly,
  className,
}: MenuProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const anchor = triggerRef.current;
    const popover = popoverRef.current;
    if (!open || !anchor || !popover) return;
    const release = keepPlaced(anchor, popover, { side: "bottom", align, gap: 6 });
    return release;
  }, [open, align]);

  const options = () => [
    ...(popoverRef.current?.querySelectorAll<HTMLElement>("[data-menu-item]") ?? []),
  ];

  const show = (focus: "first" | "last") => {
    popoverRef.current?.showPopover();
    options()
      .at(focus === "first" ? 0 : -1)
      ?.focus();
  };

  const hide = () => {
    popoverRef.current?.hidePopover();
    triggerRef.current?.focus();
  };

  const handleTriggerKey = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    show(event.key === "ArrowDown" ? "first" : "last");
  };

  const handleMenuKey = (event: KeyboardEvent) => {
    if (event.key === "Tab") {
      popoverRef.current?.hidePopover();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hide();
      return;
    }
    const all = options();
    const current = all.findIndex((option) => option === document.activeElement);
    const moved = nextMenuIndex(event.key, current, all.length);
    if (moved !== null) {
      event.preventDefault();
      all[moved]?.focus();
      return;
    }
    if (event.key.length !== 1 || event.key === " " || event.metaKey || event.ctrlKey) return;
    const recent = event.timeStamp - typed.current.at < TYPEAHEAD_RESET_MS;
    typed.current = {
      text: (recent ? typed.current.text : "") + event.key.toLowerCase(),
      at: event.timeStamp,
    };
    const labels = all.map((option) => option.dataset["menuItem"] ?? "");
    all[typeaheadIndex(typed.current.text, current, labels)]?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={classNames(
          buttonClass({ variant, size, iconOnly }),
          "ui-menu-trigger",
          className,
        )}
        aria-label={trigger ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        disabled={disabled}
        popoverTarget={id}
        onKeyDown={handleTriggerKey}
      >
        {trigger ?? label}
        {iconOnly ? null : <ChevronDown size={14} aria-hidden="true" className="ui-menu-arrow" />}
      </button>
      <div
        ref={popoverRef}
        id={id}
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-label={label}
        className="ui-menu"
        onKeyDown={handleMenuKey}
        onToggle={(event) => {
          const opened = event.newState === "open";
          setOpen(opened);
          if (opened && !popoverRef.current?.contains(document.activeElement))
            options()[0]?.focus();
        }}
      >
        {items.map((item, index) =>
          item === "separator" ? (
            <hr
              key={`separator-after-${labelBefore(items, index)}`}
              className="ui-menu-separator"
            />
          ) : (
            <MenuOption key={item.label} item={item} onDone={hide} />
          ),
        )}
      </div>
    </>
  );
}

function labelBefore(items: readonly MenuEntry[], index: number): string {
  const previous = items[index - 1];
  return typeof previous === "object" ? previous.label : "start";
}

function MenuOption({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const shared = {
    tabIndex: -1,
    "data-menu-item": item.label.toLowerCase(),
    "aria-disabled": item.disabled || undefined,
    className: classNames("ui-menu-item", item.tone === "danger" && "ui-menu-item-danger"),
  };
  const content = (
    <>
      <span className="ui-menu-icon" aria-hidden="true">
        {item.checked ? <Check size={16} /> : item.icon}
      </span>
      <span className="ui-menu-label">{item.label}</span>
      {item.shortcut ? <kbd className="ui-menu-shortcut">{item.shortcut}</kbd> : null}
    </>
  );
  const select = () => {
    if (item.disabled) return;
    onDone();
    item.onSelect?.();
  };
  if (item.href !== undefined && !item.disabled) {
    return (
      <a {...shared} role="menuitem" href={item.href} onClick={select}>
        {content}
      </a>
    );
  }
  if (item.checked !== undefined) {
    return (
      <button
        {...shared}
        type="button"
        role="menuitemcheckbox"
        aria-checked={item.checked}
        onClick={select}
      >
        {content}
      </button>
    );
  }
  return (
    <button {...shared} type="button" role="menuitem" onClick={select}>
      {content}
    </button>
  );
}
