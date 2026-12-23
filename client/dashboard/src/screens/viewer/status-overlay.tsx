import { Button, buttonClass, DitherCanvas, Panel } from "@opendesk/ui";
import { Link } from "../../components/link.tsx";
import { RouteList, type RouteListProps } from "./route-list.tsx";
import type { StatusCopy } from "./status-copy.ts";

type StatusOverlayProps = RouteListProps & {
  copy: StatusCopy;
  machineId: string;
  onRetry: () => void;
};

export function StatusOverlay({ copy, machineId, onRetry, ...routeList }: StatusOverlayProps) {
  return (
    <div className="overlay">
      <Panel className="overlay-panel">
        <DitherCanvas scene="doorway" seed={machineId} className="scene scene-strip" />
        <div className="panel-body">
          <div className="overlay-text" role={copy.working ? "status" : "alert"}>
            <h1>{copy.title}</h1>
            <p>{copy.detail}</p>
          </div>
          <RouteList {...routeList} />
          <div className="actions">
            {copy.next === "retry" ? (
              <Button variant="primary" onClick={onRetry}>
                {copy.retryLabel ?? "Try again"}
              </Button>
            ) : null}
            {copy.next === "reload" ? (
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload page
              </Button>
            ) : null}
            {copy.next === "authorize" ? (
              <Link
                href={`/authorize/${machineId}`}
                className={buttonClass({ variant: "primary" })}
              >
                Authorize this browser
              </Link>
            ) : null}
            <Link href="/" className={buttonClass()}>
              {copy.working ? "Cancel" : "Back to machines"}
            </Link>
          </div>
        </div>
      </Panel>
    </div>
  );
}
