import type { SessionStats } from "@dididesk/react";
import { DotBars, Panel } from "@dididesk/ui";
import { ROUTE_NAMES } from "../../lib/routes.ts";

const PENDING = "Measuring";

function milliseconds(value: number | null): string {
  if (value === null) return PENDING;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ms`;
}

function bitrate(kbps: number): string {
  return kbps >= 1000 ? `${(kbps / 1000).toFixed(1)} Mbps` : `${Math.round(kbps)} kbps`;
}

function rows(stats: SessionStats): [string, string][] {
  return [
    ["Route", ROUTE_NAMES[stats.route]],
    ["Path", stats.relayed ? "Relayed" : "Direct"],
    ["Latency", milliseconds(stats.roundTripMs)],
    ["Frame rate", `${Math.round(stats.fps)} fps`],
    ["Bitrate", bitrate(stats.kbps)],
    ["Lost packets", String(stats.packetsLost)],
    ["Resolution", `${stats.width} × ${stats.height}`],
    ["Buffer", milliseconds(stats.jitterBufferMs)],
    ["Encode", milliseconds(stats.encodeMs)],
    ["Decode", milliseconds(stats.decodeMs)],
  ];
}

function History({ samples }: { samples: readonly SessionStats[] }) {
  const latencies = samples.flatMap(({ roundTripMs }) =>
    roundTripMs === null ? [] : [roundTripMs],
  );
  return (
    <div className="history">
      <p>Latency over time</p>
      <DotBars values={latencies} label="Latency over time" formatValue={milliseconds} />
      <p>Bitrate over time</p>
      <DotBars
        values={samples.map(({ kbps }) => kbps)}
        label="Bitrate over time"
        formatValue={bitrate}
      />
    </div>
  );
}

export function StatsPanel({ samples }: { samples: readonly SessionStats[] }) {
  const stats = samples.at(-1);
  return (
    <Panel as="aside" className="stats" aria-label="Connection statistics">
      {stats ? (
        <>
          <dl>
            {rows(stats).map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <History samples={samples} />
        </>
      ) : (
        <p>Measuring the connection</p>
      )}
    </Panel>
  );
}
