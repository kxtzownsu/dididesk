import type { Box } from "../input/content-box.ts";

const CLIPPING = /hidden|clip|auto|scroll/;

function intersect(a: Box, b: Box): Box {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(Math.min(a.x + a.width, b.x + b.width) - x, 0),
    height: Math.max(Math.min(a.y + a.height, b.y + b.height) - y, 0),
  };
}

function frameOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, width, height };
}

export function visibleArea(video: HTMLVideoElement, picture: Box): Box {
  const { body, fullscreenElement } = video.ownerDocument;
  let area = intersect(picture, frameOf(video));
  let { position } = getComputedStyle(video);
  let inner: Element = video;
  while (inner !== fullscreenElement && position !== "fixed") {
    const outer = inner.parentElement;
    if (!outer || outer === body) break;
    const style = getComputedStyle(outer);
    if (position !== "absolute" || style.position !== "static") {
      if (CLIPPING.test(style.overflow)) area = intersect(area, frameOf(outer));
      ({ position } = style);
    }
    inner = outer;
  }
  return area;
}
