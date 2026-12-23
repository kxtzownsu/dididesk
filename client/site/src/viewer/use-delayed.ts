import { useEffect, useRef } from "react";
import { DelayLine } from "./delay-line.ts";

export function useDelayed<Value>(
  delayMs: number,
  onArrive: (value: Value) => void,
): (value: Value) => void {
  const line = useRef<DelayLine<Value>>(null);
  const frame = useRef(0);
  const arrive = useRef(onArrive);

  useEffect(() => {
    arrive.current = onArrive;
  });
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return (value) => {
    line.current ??= new DelayLine(delayMs);
    const samples = line.current;
    const idle = !samples.pending;
    samples.add(value, performance.now());
    if (!idle) return;
    const step = () => {
      const arrived = samples.advance(performance.now());
      if (arrived !== undefined) arrive.current(arrived);
      if (samples.pending) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
}
