import { DitherThumb, Segmented, Status } from "@dididesk/ui";
import { useState } from "react";
import { type CursorMode, RemoteScreen } from "./remote-screen.tsx";

const CURSOR_OPTIONS = [
  { value: "local", label: "By your browser" },
  { value: "video", label: "In the video" },
] as const;

const CURSOR_NOTES: Record<CursorMode, string> = {
  local:
    "Your browser draws the pointer, so it moves with your hand. Drag a window and watch the picture follow it.",
  video:
    "Now the pointer is part of the picture, so it arrives as late as everything else. The delay in this demo is made up.",
};

export function ViewerDemo() {
  const [cursor, setCursor] = useState<CursorMode>("local");
  return (
    <section className="browser" aria-label="Demo of the Dididesk viewer">
      <div className="browser-bar" aria-hidden="true">
        <span className="browser-marks" />
        <span className="browser-address">desk.example.com/machines/studio-mac</span>
      </div>
      <header className="session-bar">
        <DitherThumb seed="studio-mac" size={34} />
        <div className="session-machine">
          <strong>Studio Mac</strong>
          <Status tone="ok">Connected</Status>
        </div>
        <div className="session-cursor">
          <span aria-hidden="true">Pointer drawn</span>
          <Segmented
            label="Pointer drawn"
            options={CURSOR_OPTIONS}
            value={cursor}
            onChange={setCursor}
          />
        </div>
      </header>
      <RemoteScreen cursor={cursor} />
      <p className="session-note" role="status">
        {CURSOR_NOTES[cursor]}
      </p>
    </section>
  );
}
