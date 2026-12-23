import type { ControlFromViewer } from "@opendesk/protocol";

export type InputSink = {
  sendControl: (message: ControlFromViewer) => void;
  sendPointer: (packet: Uint8Array<ArrayBuffer>) => void;
};
