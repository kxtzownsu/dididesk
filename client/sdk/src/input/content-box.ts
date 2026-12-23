export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type Box = Point & Size;

const FULL_RANGE = 65_535;

function pixels(value: string): number {
  return Number.parseFloat(value) || 0;
}

function pictureSize(frame: Size, picture: Size, fit: string): Size {
  if (fit === "fill") return frame;
  const horizontal = frame.width / picture.width;
  const vertical = frame.height / picture.height;
  const scale = fit === "cover" ? Math.max(horizontal, vertical) : Math.min(horizontal, vertical);
  return { width: picture.width * scale, height: picture.height * scale };
}

export function contentBox(video: HTMLVideoElement, display: Size | null): Box | null {
  const picture =
    video.videoWidth > 0 ? { width: video.videoWidth, height: video.videoHeight } : display;
  if (!picture) return null;
  const outer = video.getBoundingClientRect();
  const style = getComputedStyle(video);
  const left = pixels(style.borderLeftWidth) + pixels(style.paddingLeft);
  const right = pixels(style.borderRightWidth) + pixels(style.paddingRight);
  const top = pixels(style.borderTopWidth) + pixels(style.paddingTop);
  const bottom = pixels(style.borderBottomWidth) + pixels(style.paddingBottom);
  const frame = { width: outer.width - left - right, height: outer.height - top - bottom };
  if (frame.width <= 0 || frame.height <= 0) return null;
  const { width, height } = pictureSize(frame, picture, style.objectFit);
  return {
    x: outer.left + left + (frame.width - width) / 2,
    y: outer.top + top + (frame.height - height) / 2,
    width,
    height,
  };
}

function toRange(offset: number, length: number): number {
  return Math.round(Math.min(Math.max(offset / length, 0), 1) * FULL_RANGE);
}

export function toDisplayPoint(point: Point, box: Box): Point {
  return { x: toRange(point.x - box.x, box.width), y: toRange(point.y - box.y, box.height) };
}

export function fromDisplayPoint(point: Point, box: Box): Point {
  return {
    x: box.x + (point.x / FULL_RANGE) * box.width,
    y: box.y + (point.y / FULL_RANGE) * box.height,
  };
}

export function isInside(point: Point, box: Box): boolean {
  return (
    point.x >= box.x &&
    point.y >= box.y &&
    point.x <= box.x + box.width &&
    point.y <= box.y + box.height
  );
}
