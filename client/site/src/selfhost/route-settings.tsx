import { CopyButton, Inset, Panel, PanelHeader, Switch } from "@dididesk/ui";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { type Route, ROUTES } from "../routes/attempts.ts";
import { environmentLines } from "./environment.ts";

const CHOICES: Record<Route, { label: string; description: string }> = {
  cloudflare: {
    label: "Cloudflare relay",
    description: "Needs a TURN key from your own Cloudflare account.",
  },
  coturn: {
    label: "coturn",
    description: "Runs next to the server, on a second domain and a few open ports.",
  },
  direct: { label: "Direct", description: "Needs nothing else, but some networks block it." },
};

const DEFAULT_ROUTES: ReadonlySet<Route> = new Set(["coturn", "direct"]);

export function RouteSettings() {
  const [chosen, setChosen] = useState(DEFAULT_ROUTES);
  const lines = environmentLines(chosen);

  function choose(route: Route, wanted: boolean) {
    const next = new Set(chosen);
    if (wanted) next.add(route);
    else next.delete(route);
    setChosen(next);
  }

  return (
    <Panel as="div" className="route-settings">
      <PanelHeader
        icon={<SlidersHorizontal />}
        title="Pick your routes"
        headingLevel={3}
        actions={<CopyButton value={lines.join("\n")} label="Copy settings" variant="ghost" />}
      />
      <div className="route-settings-body">
        {ROUTES.map((route) => (
          <Switch
            key={route}
            {...CHOICES[route]}
            checked={chosen.has(route)}
            disabled={chosen.has(route) && chosen.size === 1}
            onCheckedChange={(wanted) => choose(route, wanted)}
          />
        ))}
        <Inset className="environment">
          <pre>
            <code>
              {lines.map((line) => {
                const [name = "", value = ""] = line.split("=");
                return (
                  <span key={name} className="environment-line">
                    <span className="code-key">{name}</span>={value}
                    {"\n"}
                  </span>
                );
              })}
            </code>
          </pre>
        </Inset>
      </div>
    </Panel>
  );
}
