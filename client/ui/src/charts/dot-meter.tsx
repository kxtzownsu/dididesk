import type { ComponentProps } from "react";
import { classNames } from "../lib/class-names";

export type DotMeterProps = Omit<ComponentProps<"div">, "children"> & {
  value: number;
  max: number;
  label: string;
  tone?: "accent" | "ok" | "warn" | "bad" | undefined;
  segments?: number | undefined;
  valueText?: string | undefined;
};

export function litSegments(value: number, max: number, segments: number): number {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.max(1, Math.round(Math.min(1, value / max) * segments));
}

export function DotMeter({
  value,
  max,
  label,
  tone = "accent",
  segments = 24,
  valueText,
  className,
  ...rest
}: DotMeterProps) {
  const lit = litSegments(value, max, segments);
  const positions = Array.from({ length: segments }, (_, position) => position);
  return (
    <div
      {...rest}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={valueText}
      className={classNames("ui-dot-meter", `ui-dot-meter-${tone}`, className)}
    >
      {positions.map((position) => (
        <span
          key={position}
          data-lit={position < lit || undefined}
          data-head={position === lit - 1 || undefined}
        />
      ))}
    </div>
  );
}
