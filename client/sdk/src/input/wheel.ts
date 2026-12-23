const LINE_PIXELS = 16;

export type WheelDelta = { dx: number; dy: number };

export function wheelPixels(
  event: WheelEvent,
  page: { width: number; height: number },
): WheelDelta {
  switch (event.deltaMode) {
    case WheelEvent.DOM_DELTA_LINE:
      return { dx: event.deltaX * LINE_PIXELS, dy: event.deltaY * LINE_PIXELS };
    case WheelEvent.DOM_DELTA_PAGE:
      return { dx: event.deltaX * page.width, dy: event.deltaY * page.height };
    default:
      return { dx: event.deltaX, dy: event.deltaY };
  }
}
