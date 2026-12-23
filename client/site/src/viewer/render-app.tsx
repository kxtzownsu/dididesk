import { DotMeter, Figure } from "@opendesk/ui";
import { useEffect, useRef, useState } from "react";

const TOTAL_FRAMES = 720;
const FRAMES_PER_STEP = 6;
const STEP_MS = 900;

function prefersStillness(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function RenderApp() {
  const [frame, setFrame] = useState(438);
  const root = useRef<HTMLDivElement>(null);
  const done = frame >= TOTAL_FRAMES;

  useEffect(() => {
    const element = root.current;
    if (!element || done || prefersStillness()) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (!entry?.isIntersecting) return;
      timer = setInterval(
        () => setFrame((value) => Math.min(TOTAL_FRAMES, value + FRAMES_PER_STEP)),
        STEP_MS,
      );
    });
    observer.observe(element);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [done]);

  return (
    <div className="render" ref={root}>
      <p className="render-name">cut-03.mov</p>
      <Figure value={`${Math.floor((frame / TOTAL_FRAMES) * 100)}`} unit={done ? "% done" : "%"} />
      <DotMeter label="Render progress" value={frame} max={TOTAL_FRAMES} segments={22} />
      <p className="render-frames">
        Frame {frame} of {TOTAL_FRAMES}
      </p>
    </div>
  );
}
