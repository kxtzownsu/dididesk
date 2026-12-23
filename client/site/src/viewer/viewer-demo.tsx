import { Status } from "@dididesk/ui";
import { RemoteScreen } from "./remote-screen.tsx";

export function ViewerDemo() {
  return (
    <section className="browser" aria-label="Demo of the Dididesk viewer">
      <header className="browser-bar">
        <span className="browser-marks" aria-hidden="true" />
        <span className="browser-address" aria-hidden="true">
          desk.example.com/connect/studio-mac
        </span>
        <Status tone="ok">Connected</Status>
      </header>
      <RemoteScreen />
    </section>
  );
}
