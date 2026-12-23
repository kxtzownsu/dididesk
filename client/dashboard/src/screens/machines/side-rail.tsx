import type { Route } from "@opendesk/react";
import { DotMeter, Figure, Panel, PanelHeader } from "@opendesk/ui";
import { Activity, Globe, Route as RouteIcon } from "lucide-react";
import { Link } from "../../components/link.tsx";
import { browserLabel } from "../../lib/browser-label.ts";
import type { MachinesData } from "../../lib/machines.tsx";
import { ROUTE_NAMES } from "../../lib/routes.ts";

function Share({ label, part, whole }: { label: string; part: number; whole: number }) {
  return (
    <>
      <Figure value={part} unit={`of ${whole}`} size="lg" />
      <DotMeter value={part} max={Math.max(1, whole)} label={label} />
    </>
  );
}

export function SideRail({ data, routes }: { data: MachinesData; routes: readonly Route[] }) {
  const { machines, authorized } = data;
  const online = machines.filter((machine) => machine.online).length;
  return (
    <aside className="rail" aria-label="Overview">
      {machines.length > 0 ? (
        <Panel>
          <PanelHeader title="Online now" icon={<Activity size={16} />} />
          <div className="panel-body">
            <Share label="Machines online" part={online} whole={machines.length} />
          </div>
        </Panel>
      ) : null}
      <Panel>
        <PanelHeader title="This browser" icon={<Globe size={16} />} />
        <div className="panel-body">
          <p>{browserLabel(navigator.userAgent)}</p>
          {machines.length > 0 ? (
            <>
              <Share
                label="Machines this browser may connect to"
                part={authorized.size}
                whole={machines.length}
              />
              <p className="quiet">machines it may connect to</p>
            </>
          ) : null}
          <Link href="/settings" className="text-link">
            Manage browsers
          </Link>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Connection routes" icon={<RouteIcon size={16} />} />
        <div className="panel-body">
          <ol className="route-order">
            {routes.map((route) => (
              <li key={route}>{ROUTE_NAMES[route]}</li>
            ))}
          </ol>
          <p className="quiet">
            Tried in this order. The route that last worked for a machine goes first.
          </p>
        </div>
      </Panel>
    </aside>
  );
}
