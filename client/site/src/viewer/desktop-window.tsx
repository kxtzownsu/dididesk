import type { PointerEvent, ReactNode } from "react";
import type { App } from "./desktop-state.ts";
import type { Point } from "./delay-line.ts";

type Props = {
  app: App;
  title: string;
  layer: number;
  offset: Point;
  front: boolean;
  onRaise: () => void;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  children: ReactNode;
};

export function DesktopWindow(props: Props) {
  const { app, title, layer, offset, front, onRaise, onGrab, children } = props;
  const moved = offset.x !== 0 || offset.y !== 0;
  return (
    <section
      className="desktop-window"
      data-app={app}
      data-layer={layer}
      data-front={front}
      aria-label={title}
      style={moved ? { transform: `translate(${offset.x}px, ${offset.y}px)` } : undefined}
      onPointerDown={onRaise}
    >
      <header className="desktop-window-bar" onPointerDown={onGrab}>
        <span className="desktop-window-marks" aria-hidden="true" />
        <span>{title}</span>
      </header>
      {children}
    </section>
  );
}
