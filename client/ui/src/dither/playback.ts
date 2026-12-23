const FRAME_MS = 1000 / 14;
export const STILL_SECONDS = 5;

export function playWhileVisible(element: Element, draw: (seconds: number) => void): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let onScreen = false;
  let frame = 0;
  let last = 0;
  let elapsed = STILL_SECONDS * 1000;

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const since = now - last;
    if (since < FRAME_MS) return;
    elapsed += Math.min(since, FRAME_MS * 2);
    last = now;
    draw(elapsed / 1000);
  };

  const update = () => {
    const playing = onScreen && !document.hidden && !reduced.matches;
    if (playing === frame > 0) return;
    if (playing) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
      return;
    }
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const handleMotionChange = () => {
    update();
    if (!reduced.matches) return;
    elapsed = STILL_SECONDS * 1000;
    draw(STILL_SECONDS);
  };

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)?.isIntersecting ?? false;
    update();
  });
  draw(STILL_SECONDS);
  observer.observe(element);
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", handleMotionChange);

  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", update);
    reduced.removeEventListener("change", handleMotionChange);
    cancelAnimationFrame(frame);
  };
}
