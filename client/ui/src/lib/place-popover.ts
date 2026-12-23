export type Side = "top" | "bottom";
export type Align = "start" | "center" | "end";

type Box = { left: number; top: number; right: number; bottom: number };
type Size = { width: number; height: number };

export type Placement = { left: number; top: number; side: Side };

const EDGE = 8;

export function choosePlacement(
  anchor: Box,
  popover: Size,
  viewport: Size,
  { side, align, gap }: { side: Side; align: Align; gap: number },
): Placement {
  const room = {
    top: anchor.top - gap - EDGE,
    bottom: viewport.height - anchor.bottom - gap - EDGE,
  };
  const opposite = side === "top" ? "bottom" : "top";
  const chosen = room[side] < popover.height && room[opposite] > room[side] ? opposite : side;
  const aligned = {
    start: anchor.left,
    center: (anchor.left + anchor.right - popover.width) / 2,
    end: anchor.right - popover.width,
  }[align];
  const furthest = viewport.width - popover.width - EDGE;
  const lowest = viewport.height - popover.height - EDGE;
  const top = chosen === "top" ? anchor.top - gap - popover.height : anchor.bottom + gap;
  return {
    left: Math.max(EDGE, Math.min(aligned, furthest)),
    top: Math.max(EDGE, Math.min(top, lowest)),
    side: chosen,
  };
}

export function keepPlaced(
  anchor: HTMLElement,
  popover: HTMLElement,
  options: { side: Side; align: Align; gap: number },
): () => void {
  const place = () => {
    const { left, top, side } = choosePlacement(
      anchor.getBoundingClientRect(),
      { width: popover.offsetWidth, height: popover.offsetHeight },
      { width: document.documentElement.clientWidth, height: window.innerHeight },
      options,
    );
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
    popover.dataset["side"] = side;
  };
  place();
  window.addEventListener("scroll", place, { capture: true, passive: true });
  window.addEventListener("resize", place);
  return () => {
    window.removeEventListener("scroll", place, { capture: true });
    window.removeEventListener("resize", place);
  };
}
