import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { classNames } from "../lib/class-names";
import { STILL_SECONDS } from "./playback";
import type { Seed } from "./random";
import type { DitherScene } from "./scenes";
import { attachDither } from "./surface";

export type DitherThumbProps = Omit<ComponentProps<"canvas">, "children"> & {
  seed: Seed;
  size?: number | undefined;
  scene?: DitherScene | undefined;
};

const CELLS_ACROSS = 22;

export function DitherThumb({
  seed,
  size = 44,
  scene = "machine",
  className,
  ...rest
}: DitherThumbProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const cells = Math.max(CELLS_ACROSS, Math.round(size / 3));
    attachDither(ref.current, size / cells, { scene, seed, cols: cells, rows: cells })?.(
      STILL_SECONDS,
    );
  }, [seed, size, scene]);

  return (
    <canvas
      {...rest}
      ref={ref}
      width={size}
      height={size}
      aria-hidden="true"
      className={classNames("ui-dither-thumb", className)}
    />
  );
}
