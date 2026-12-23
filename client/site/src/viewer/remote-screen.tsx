import { Clapperboard, Folder, SquareTerminal } from "lucide-react";
import { type PointerEvent, type ReactNode, useReducer, useRef } from "react";
import cursorImage from "../art/cursor.svg";
import wallpaper from "../art/doorway.png";
import trayMark from "../art/tray-connected.svg";
import { type App, APPS, frontApp, INITIAL_DESKTOP, reduceDesktop } from "./desktop-state.ts";
import { DesktopWindow } from "./desktop-window.tsx";
import { FilesApp } from "./files-app.tsx";
import type { Point } from "./delay-line.ts";
import { RenderApp } from "./render-app.tsx";
import { TerminalApp } from "./terminal-app.tsx";
import { useDelayed } from "./use-delayed.ts";

export type CursorMode = "local" | "video";

type Program = { name: string; title: string; icon: ReactNode; content: ReactNode };
type Drag = { app: App; from: Point; offset: Point };
type RemoteInput = { point: Point; drag: Drag | null };

const PICTURE_DELAY_MS = 110;

const PROGRAMS: Record<App, Program> = {
  files: { name: "Files", title: "renders", icon: <Folder />, content: <FilesApp /> },
  terminal: {
    name: "Terminal",
    title: "Terminal",
    icon: <SquareTerminal />,
    content: <TerminalApp />,
  },
  render: { name: "Render", title: "Render", icon: <Clapperboard />, content: <RenderApp /> },
};

function pointOn(screen: HTMLElement, event: PointerEvent): Point {
  const bounds = screen.getBoundingClientRect();
  return {
    x: Math.min(bounds.width, Math.max(0, event.clientX - bounds.left)),
    y: Math.min(bounds.height, Math.max(0, event.clientY - bounds.top)),
  };
}

export function RemoteScreen({ cursor }: { cursor: CursorMode }) {
  const [desktop, dispatch] = useReducer(reduceDesktop, INITIAL_DESKTOP);
  const screen = useRef<HTMLDivElement>(null);
  const sprite = useRef<HTMLImageElement>(null);
  const drag = useRef<Drag>(null);
  const front = frontApp(desktop);

  const sendPointer = useDelayed<RemoteInput>(PICTURE_DELAY_MS, ({ point, drag: held }) => {
    if (sprite.current) {
      sprite.current.style.transform = `translate(${point.x}px, ${point.y}px)`;
      sprite.current.dataset.moved = "true";
    }
    if (!held) return;
    const { app, from, offset } = held;
    dispatch({
      type: "move",
      app,
      offset: { x: offset.x + point.x - from.x, y: offset.y + point.y - from.y },
    });
  });

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (!screen.current) return;
    sendPointer({ point: pointOn(screen.current, event), drag: drag.current });
  }

  function drop() {
    drag.current = null;
  }

  function grab(app: App, event: PointerEvent<HTMLElement>) {
    if (!screen.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { app, from: pointOn(screen.current, event), offset: desktop.offsets[app] };
  }

  return (
    <div
      ref={screen}
      className="remote-screen"
      data-cursor={cursor}
      onPointerMove={follow}
      onPointerDown={follow}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      <img className="remote-wallpaper" src={wallpaper} width={400} height={200} alt="" />
      <div className="remote-menu-bar" aria-hidden="true">
        <strong>{front ? PROGRAMS[front].name : "Desktop"}</strong>
        <span>File</span>
        <span>Edit</span>
        <span>View</span>
        <img src={trayMark} width={24} height={16} alt="" />
      </div>
      {APPS.filter((app) => !desktop.closed.includes(app)).map((app) => (
        <DesktopWindow
          key={app}
          app={app}
          title={PROGRAMS[app].title}
          layer={desktop.stack.indexOf(app)}
          offset={desktop.offsets[app]}
          front={app === front}
          onRaise={() => dispatch({ type: "raise", app })}
          onGrab={(event) => grab(app, event)}
        >
          {PROGRAMS[app].content}
        </DesktopWindow>
      ))}
      <div className="remote-dock" role="group" aria-label="Apps on the demo computer">
        {APPS.map((app) => (
          <button
            key={app}
            type="button"
            className="remote-dock-app"
            aria-pressed={!desktop.closed.includes(app)}
            onClick={() => dispatch({ type: "toggle", app })}
          >
            {PROGRAMS[app].icon}
            <span className="ui-visually-hidden">{PROGRAMS[app].name}</span>
          </button>
        ))}
      </div>
      <img ref={sprite} className="remote-cursor" src={cursorImage} width={18} height={27} alt="" />
    </div>
  );
}
