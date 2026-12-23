import type { Route } from "@opendesk/protocol";

export type RelayLease = { route: Route; startedAt: number; revocation: string | null };
export type ViewerSession = { id: string; attempt: number; lease: RelayLease | null };

type PeerBase = { id: string; machineId: string; ready: boolean };
export type HostPeer = PeerBase & {
  role: "host";
  pingedAt: number;
  revokedBeforeReady: string[];
};
export type ViewerPeer = PeerBase & {
  role: "viewer";
  issuer: string;
  userHash: string;
  sessions: ViewerSession[];
};
export type Peer = HostPeer | ViewerPeer;

export type RoomConnection = {
  readonly peer: Peer;
  savePeer(peer: Peer): void;
  send(text: string): void;
  close(code: number, reason: string): void;
  automaticPongAt?(): number | null;
};
