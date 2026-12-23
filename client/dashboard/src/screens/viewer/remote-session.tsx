import type { Machine } from "@opendesk/protocol";
import {
  type NoticeCode,
  type OpenDeskError,
  RemoteDesktop,
  type RemoteDesktopHandle,
  type Route,
  type SessionState,
  type SessionStats,
} from "@opendesk/react";
import { useRef, useState } from "react";
import type { StatusTone } from "../../components/status.tsx";
import { ROUTE_NAMES } from "../../lib/routes.ts";
import type { ViewerCredentials } from "../../sdk.ts";
import { QUALITIES, type Quality } from "./quality.ts";
import { SessionBanners } from "./session-banners.tsx";
import { StatsPanel } from "./stats-panel.tsx";
import { describeState } from "./status-copy.ts";
import { StatusOverlay } from "./status-overlay.tsx";
import { Toolbar } from "./toolbar.tsx";
import { useAutoHide } from "./use-auto-hide.ts";
import { useFullscreen } from "./use-fullscreen.ts";

const REVEAL_EDGE_PX = 8;
const SAMPLES_KEPT = 40;

function connectionSummary(state: SessionState): { tone: StatusTone; word: string } {
  if (state.status === "connecting") return { tone: "busy", word: "Connecting" };
  if (state.status === "reconnecting") return { tone: "busy", word: "Reconnecting" };
  if (state.status === "closed") return { tone: "idle", word: "Not connected" };
  const route = ROUTE_NAMES[state.route];
  const relayedDirect = state.route === "direct" && state.relayed;
  return { tone: "ok", word: relayedDirect ? "Direct, relayed" : route };
}

type RemoteSessionProps = {
  machine: Machine;
  credentials: ViewerCredentials;
  routes: readonly Route[];
};

export function RemoteSession({ machine, credentials, routes }: RemoteSessionProps) {
  const stage = useRef<HTMLElement>(null);
  const desktop = useRef<RemoteDesktopHandle>(null);
  const exit = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<SessionState>({ status: "connecting", route: null });
  const [attempted, setAttempted] = useState<Route[]>([]);
  const [samples, setSamples] = useState<SessionStats[]>([]);
  const [notice, setNotice] = useState<NoticeCode | null>(null);
  const [problem, setProblem] = useState<OpenDeskError | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [quality, setQuality] = useState<Quality>("best");
  const [statsOpen, setStatsOpen] = useState(false);
  const toolbar = useAutoHide(state.status !== "connected");
  const fullscreen = useFullscreen(stage);
  const copy = describeState(state, machine.name);
  const summary = connectionSummary(state);

  const focusScreen = () => desktop.current?.focus();

  function follow(next: SessionState) {
    setState(next);
    if (next.status === "connected") {
      setAttempted([]);
      toolbar.reveal();
      focusScreen();
      return;
    }
    setSamples([]);
    if (next.status === "closed") return;
    const { route } = next;
    setAttempted((earlier) => {
      if (route === null) return [];
      return earlier.includes(route) ? earlier : [...earlier, route];
    });
  }

  return (
    <main
      ref={stage}
      className="fixed inset-0 overflow-hidden bg-background"
      onPointerMove={(event) => {
        if (event.clientY <= REVEAL_EDGE_PX) toolbar.reveal();
      }}
    >
      <RemoteDesktop
        ref={desktop}
        serverUrl={window.location.origin}
        machineId={machine.id}
        hostKey={credentials.hostKey}
        getGrant={credentials.getGrant}
        viewOnly={viewOnly}
        settings={QUALITIES[quality].settings}
        label={`Screen of ${machine.name}`}
        onStateChange={follow}
        onStats={(sample) => setSamples((earlier) => [...earlier.slice(1 - SAMPLES_KEPT), sample])}
        onNotice={setNotice}
        onError={setProblem}
        onKeyboardRelease={() => {
          toolbar.reveal();
          exit.current?.querySelector("a")?.focus();
        }}
      />
      <Toolbar
        machineName={machine.name}
        connection={summary.word}
        tone={summary.tone}
        visible={toolbar.visible}
        exitRef={exit}
        viewOnly={viewOnly}
        canControl={state.status !== "connected" || state.canControl}
        quality={quality}
        statsOpen={statsOpen}
        fullscreen={fullscreen}
        onViewOnly={setViewOnly}
        onQuality={(next) => {
          setQuality(next);
          focusScreen();
        }}
        onPointerLock={() => desktop.current?.requestPointerLock()}
        onStats={setStatsOpen}
        onDone={focusScreen}
      />
      {toolbar.visible ? null : (
        <button
          type="button"
          aria-label="Show controls"
          className="absolute top-0 left-1/2 z-20 flex h-5 w-20 -translate-x-1/2 cursor-pointer justify-center"
          onClick={toolbar.reveal}
        >
          <span aria-hidden="true" className="h-1 w-12 rounded-b-full bg-ring" />
        </button>
      )}
      {statsOpen && state.status === "connected" ? <StatsPanel samples={samples} /> : null}
      {state.status === "connected" ? (
        <SessionBanners
          machineName={machine.name}
          notice={notice}
          problem={problem}
          onDismiss={() => {
            setNotice(null);
            setProblem(null);
          }}
        />
      ) : null}
      {copy ? (
        <StatusOverlay
          copy={copy}
          machineId={machine.id}
          state={state}
          routes={routes}
          attempted={attempted}
          onRetry={() => {
            setProblem(null);
            setNotice(null);
            setAttempted([]);
            desktop.current?.reconnect();
          }}
        />
      ) : null}
    </main>
  );
}
