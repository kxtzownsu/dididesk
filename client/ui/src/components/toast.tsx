import { X } from "lucide-react";
import { createContext, use, useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { Button } from "./button";
import { PixelGlyph } from "./pixel-glyph";

export type ToastTone = "ok" | "warn" | "bad" | "idle";

export type ToastProps = {
  children: ReactNode;
  tone?: ToastTone | undefined;
  title?: ReactNode;
  action?: ReactNode;
  onDismiss?: (() => void) | undefined;
  duration?: number | undefined;
  className?: string | undefined;
};

const GLYPHS: Record<ToastTone, readonly string[]> = {
  ok: [".......", "......#", ".....##", "#...##.", "##.##..", ".###...", "..#...."],
  warn: ["...#...", "...#...", "...#...", "...#...", ".......", "...#...", "...#..."],
  bad: ["#.....#", "##...##", ".##.##.", "..###..", ".##.##.", "##...##", "#.....#"],
  idle: ["...#...", ".......", "..##...", "...#...", "...#...", "...#...", "..###.."],
};

const InsideRegion = createContext(false);

export function Toast({
  children,
  tone = "idle",
  title,
  action,
  onDismiss,
  duration,
  className,
}: ToastProps) {
  const announcedByRegion = use(InsideRegion);
  const [held, setHeld] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (duration === undefined || held) return;
    const timer = setTimeout(() => dismiss.current?.(), duration);
    return () => clearTimeout(timer);
  }, [duration, held]);

  return (
    <div
      role={tone === "bad" ? "alert" : announcedByRegion ? undefined : "status"}
      className={classNames("ui-toast", `ui-toast-${tone}`, className)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <PixelGlyph rows={GLYPHS[tone]} className="ui-toast-mark" />
      <div className="ui-toast-text">
        {title ? <p className="ui-toast-title">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action}
      {onDismiss ? (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          icon={<X size={14} aria-hidden="true" />}
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      ) : null}
    </div>
  );
}

export type ToastRegionProps = ComponentProps<"section">;

export function ToastRegion({ className, ...rest }: ToastRegionProps) {
  return (
    <InsideRegion value={true}>
      <section
        aria-label="Notifications"
        {...rest}
        aria-live="polite"
        className={classNames("ui-toast-region", className)}
      />
    </InsideRegion>
  );
}
