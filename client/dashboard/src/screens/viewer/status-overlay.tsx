import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "../../components/link.tsx";
import { CenteredCard } from "../../components/page.tsx";
import { HOME } from "../../lib/router.ts";
import { RouteList, type RouteListProps } from "./route-list.tsx";
import type { StatusCopy } from "./status-copy.ts";

type StatusOverlayProps = RouteListProps & {
  copy: StatusCopy;
  machineId: string;
  onRetry: () => void;
};

export function StatusOverlay({ copy, machineId, onRetry, ...routeList }: StatusOverlayProps) {
  return (
    <div
      role={copy.working ? "status" : "alert"}
      data-overlay
      className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-background px-4 py-24"
    >
      <CenteredCard scene="doorway" seed={machineId} title={copy.title} description={copy.detail}>
        <RouteList {...routeList} />
        <div className="grid gap-2">
          {copy.next === "retry" ? (
            <Button onClick={onRetry}>{copy.retryLabel ?? "Try again"}</Button>
          ) : null}
          {copy.next === "reload" ? (
            <Button onClick={() => window.location.reload()}>Reload page</Button>
          ) : null}
          {copy.next === "authorize" ? (
            <Link href={`/authorize/${machineId}`} className={buttonVariants()}>
              Authorize this browser
            </Link>
          ) : null}
          <Link href={HOME} className={buttonVariants({ variant: "outline" })}>
            {copy.working ? "Cancel" : "Back to machines"}
          </Link>
        </div>
      </CenteredCard>
    </div>
  );
}
