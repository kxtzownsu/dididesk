import { cloneElement, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactElement, ReactNode } from "react";
import { keepPlaced } from "../lib/place-popover";
import type { Side } from "../lib/place-popover";

type DescribableProps = {
  "aria-label"?: string | undefined;
  "aria-describedby"?: string | undefined;
};

export type TooltipProps = {
  label: ReactNode;
  children: ReactElement<DescribableProps>;
  side?: Side | undefined;
};

const OPEN_DELAY_MS = 350;
const CLOSE_DELAY_MS = 120;

export function Tooltip({ label, children, side = "top" }: TooltipProps) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!open || !anchor || !popover) return;
    popover.showPopover();
    const release = keepPlaced(anchor, popover, { side, align: "center", gap: 8 });
    return () => {
      release();
      if (popover.isConnected) popover.hidePopover();
    };
  }, [open, side]);

  const schedule = (next: boolean, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  };

  const dismiss = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  const handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== "touch") schedule(true, OPEN_DELAY_MS);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    event.preventDefault();
    dismiss();
  };

  const repeatsName = children.props["aria-label"] === label;
  const describedBy = [children.props["aria-describedby"], !repeatsName && id]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      ref={anchorRef}
      role="presentation"
      className="ui-tooltip-anchor"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={() => schedule(false, CLOSE_DELAY_MS)}
      onPointerDown={dismiss}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) schedule(true, 0);
      }}
      onBlur={dismiss}
      onKeyDown={handleKeyDown}
    >
      {cloneElement(children, { "aria-describedby": describedBy || undefined })}
      <span ref={popoverRef} id={id} role="tooltip" popover="manual" className="ui-tooltip">
        {label}
      </span>
    </span>
  );
}
