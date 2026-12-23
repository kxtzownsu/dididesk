import type { Box } from "../input/content-box.ts";
import type { Placement } from "./cursor-overlay.ts";
import type { CursorShape } from "./shape.ts";

const LARGEST_CSS_CURSOR = 127;
const UNNOTICEABLE = 0.5;

export function drawnBox({ shape, at, scale }: Placement): Box {
  return {
    x: at.x - shape.hotspotX * scale,
    y: at.y - shape.hotspotY * scale,
    width: shape.width * scale,
    height: shape.height * scale,
  };
}

export function canBeCssCursor(placement: Placement): boolean {
  const { shape, visible } = placement;
  const { x, y, width, height } = drawnBox(placement);
  const unstretchedHeight = (width * shape.pixelHeight) / shape.pixelWidth;
  return (
    Math.max(width, height) <= LARGEST_CSS_CURSOR &&
    Math.abs(unstretchedHeight - height) <= UNNOTICEABLE &&
    x >= visible.x &&
    y >= visible.y &&
    x + width <= visible.x + visible.width &&
    y + height <= visible.y + visible.height
  );
}

export function cssCursor(shape: CursorShape, scale: number): string {
  const resolution = shape.pixelWidth / (shape.width * scale);
  const image = `image-set(url("data:image/png;base64,${shape.image}") ${resolution.toFixed(4)}x)`;
  const x = Math.round(shape.hotspotX * scale);
  const y = Math.round(shape.hotspotY * scale);
  return `${image} ${x} ${y}, default`;
}
