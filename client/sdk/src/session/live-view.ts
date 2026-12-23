import type { CursorState } from "../cursor/cursor-state.ts";
import { CursorView } from "../cursor/cursor-view.ts";
import type { ControlFromHost } from "@opendesk/protocol";
import type { OpenConnection } from "../connection/connection.ts";
import type { Size } from "../input/content-box.ts";
import { InputCapture } from "../input/input-capture.ts";
import { type SessionStats, StatsMonitor } from "../stats/stats-monitor.ts";

export type LiveViewOptions = {
  connection: OpenConnection;
  cursor: CursorState;
  video: HTMLVideoElement;
  input: HTMLElement | null;
  display: () => Size | null;
  statsIntervalMs: number;
  emitStats: (stats: SessionStats) => void;
  report: (error: unknown) => void;
};

export class LiveView {
  private readonly stats: StatsMonitor;
  private readonly capture: InputCapture | null;
  private readonly cursorView: CursorView;

  constructor(options: LiveViewOptions) {
    const { connection, cursor, video, input, display, statsIntervalMs, emitStats, report } =
      options;
    const { peer, route, canControl } = connection;
    this.stats = new StatsMonitor({
      peer,
      route,
      intervalMs: statsIntervalMs,
      emit: emitStats,
      fail: report,
    });
    const controlled = canControl ? input : null;
    this.cursorView = new CursorView({ state: cursor, video, controlled, display, fail: report });
    this.capture = controlled
      ? new InputCapture({
          surface: controlled,
          video,
          display,
          report,
          sink: {
            sendControl: (message) => peer.channels.sendControl(message),
            sendPointer: (packet) => peer.channels.sendPointer(packet),
          },
        })
      : null;
  }

  receive(message: ControlFromHost): void {
    this.stats.receive(message);
  }

  dispose(): void {
    this.capture?.dispose();
    this.cursorView.dispose();
    this.stats.dispose();
  }
}
