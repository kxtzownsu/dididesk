import type { Peer } from "./peers.ts";

export type SignalingHub = {
  connect(request: Request, peer: Peer): Promise<Response>;
  onlineMachines(machineIds: readonly string[]): Promise<ReadonlySet<string>>;
  endSessions(machineId: string): Promise<void>;
  disconnectMachine(machineId: string): Promise<void>;
  disconnectIssuer(machineId: string, issuer: string): Promise<void>;
};
