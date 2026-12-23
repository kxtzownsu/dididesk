import { Status } from "@dididesk/ui";
import doorway from "../art/doorway.png";

export function HostApp() {
  return (
    <div className="host-app" aria-hidden="true">
      <div className="host-app-menu">
        <span data-size="logo" />
        <span />
        <span data-current="true" />
        <span />
      </div>
      <div className="host-app-main">
        <span className="host-app-title">Support session</span>
        <div className="host-app-viewer">
          <img src={doorway} width={400} height={200} loading="lazy" alt="" />
          <Status tone="ok">Connected</Status>
        </div>
      </div>
    </div>
  );
}
