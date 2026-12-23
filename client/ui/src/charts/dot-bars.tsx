import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { classNames } from "../lib/class-names";
import { useElementSize } from "../lib/use-element-size";
import { layoutDots, paintDots } from "./dot-columns";

export type DotBarsProps = Omit<ComponentProps<"div">, "children"> & {
  values: readonly number[];
  label: string;
  max?: number | undefined;
  formatValue?: ((value: number) => string) | undefined;
};

export function describeValues(
  label: string,
  values: readonly number[],
  format: (value: number) => string,
): string {
  const latest = values.at(-1);
  if (latest === undefined) return `${label}. No data yet.`;
  return `${label}. Latest ${format(latest)}, highest ${format(Math.max(...values))}.`;
}

export function DotBars({
  values,
  label,
  max,
  formatValue = String,
  className,
  ...rest
}: DotBarsProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useElementSize(frameRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || size.width === 0) return;
    canvas.width = Math.round(size.width * size.ratio);
    canvas.height = Math.round(size.height * size.ratio);
    const style = getComputedStyle(canvas);
    paintDots(context, layoutDots(values, max, size.width, size.height), size, {
      dim: style.getPropertyValue("--line-strong"),
      low: style.getPropertyValue("--accent-600"),
      high: style.getPropertyValue("--accent-400"),
      peak: style.getPropertyValue("--accent-50"),
    });
  }, [values, max, size]);

  return (
    <div
      {...rest}
      ref={frameRef}
      role="img"
      aria-label={describeValues(label, values, formatValue)}
      className={classNames("ui-dot-bars", className)}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
