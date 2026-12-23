import { useEffect, useState } from "react";
import type { RefObject } from "react";

export type ElementSize = { width: number; height: number; ratio: number };

const EMPTY: ElementSize = { width: 0, height: 0, ratio: 1 };

export function useElementSize(ref: RefObject<HTMLElement | null>): ElementSize {
  const [size, setSize] = useState(EMPTY);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        ratio: window.devicePixelRatio || 1,
      };
      setSize((last) =>
        last.width === next.width && last.height === next.height && last.ratio === next.ratio
          ? last
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ref]);
  return size;
}
