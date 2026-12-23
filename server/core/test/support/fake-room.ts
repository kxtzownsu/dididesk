import { randomId } from "@opendesk/grants";
import type { IceProvider } from "../../src/ice/provider.ts";
import type { RateLimiter } from "../../src/limits/limiter.ts";
import type { HostPeer, Peer, RoomConnection, ViewerPeer } from "../../src/signaling/peers.ts";
import { type RoomServices, SignalingRoom } from "../../src/signaling/room.ts";
import type { LogEntry } from "../../src/support/log.ts";
import { createTestClock } from "./clock.ts";

export const MACHINE_ID = "machine_0123456789AB";
export const unlimited: RateLimiter = { consume: () => Promise.resolve(true) };

type Message = { type: string } & Record<string, unknown>;

export class FakeSocket {
  readonly received: string[] = [];
  closeCode: number | null = null;
  pongAt: number | null = null;
  #attachment: string;

  constructor(peer: Peer) {
    this.#attachment = JSON.stringify(peer);
  }

  get peer(): Peer {
    return JSON.parse(this.#attachment) as Peer;
  }

  connection(): RoomConnection {
    return {
      peer: this.peer,
      savePeer: (peer) => {
        this.#attachment = JSON.stringify(peer);
      },
      send: (text) => this.received.push(text),
      close: (code) => {
        this.closeCode = code;
      },
      automaticPongAt: () => this.pongAt,
    };
  }

  take(): Message[] {
    return this.received.splice(0).map((text) => JSON.parse(text) as Message);
  }
}

export function createRelayProvider() {
  const revoked: string[] = [];
  let issued = 0;
  const provider: IceProvider = {
    issue: () => {
      issued += 1;
      const username = `user-${issued}`;
      const server = { urls: ["turn:turn.example"], username, credential: "secret" };
      return Promise.resolve({ iceServers: [server], revocation: username });
    },
    revoke: (username) => {
      revoked.push(username);
      return Promise.resolve();
    },
  };
  return { provider, revoked };
}

export function createFakeRoom(changes: Partial<RoomServices> = {}) {
  const clock = createTestClock();
  const logs: LogEntry[] = [];
  const seen: number[] = [];
  const sockets = new Set<FakeSocket>();
  const services: RoomServices = {
    routes: ["cloudflare", "coturn", "direct"],
    routeTimeoutMs: 4000,
    iceProviders: {},
    relayUsage: null,
    limiter: unlimited,
    clock,
    log: (entry) => logs.push(entry),
    machineSeen: (_machineId, at) => {
      seen.push(at);
      return Promise.resolve();
    },
    ...changes,
  };
  const freshRoom = () =>
    new SignalingRoom(services, () =>
      [...sockets]
        .filter((socket) => socket.closeCode === null)
        .map((socket) => socket.connection()),
    );

  async function connect(peer: Peer): Promise<FakeSocket> {
    const socket = new FakeSocket(peer);
    sockets.add(socket);
    await freshRoom().join(socket.connection());
    return socket;
  }

  return {
    clock,
    logs,
    seen,
    freshRoom,
    connectHost: () => {
      const pingedAt = clock.now().getTime();
      const peer: HostPeer = { role: "host", id: randomId(), machineId: MACHINE_ID, pingedAt };
      return connect(peer);
    },
    connectViewer: (issuer = "issuer") => {
      const base = { role: "viewer" as const, id: randomId(), machineId: MACHINE_ID };
      const peer: ViewerPeer = { ...base, issuer, userHash: "user-hash", sessions: [] };
      return connect(peer);
    },
    deliver: (socket: FakeSocket, message: unknown) =>
      freshRoom().receive(
        socket.connection(),
        typeof message === "string" ? message : JSON.stringify(message),
      ),
    leave: async (socket: FakeSocket) => {
      const { peer } = socket;
      sockets.delete(socket);
      await freshRoom().leave(peer);
    },
  };
}
