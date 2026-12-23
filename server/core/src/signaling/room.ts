import {
  FromHost,
  FromViewer,
  isRelayRoute,
  MAX_MESSAGE_BYTES,
  parseMessage,
  type Route,
  type ServerErrorCode,
  type ServerReady as ServerReadySchema,
  type SessionRequest as SessionRequestSchema,
} from "@dididesk/protocol";
import type * as v from "valibot";
import type { RateLimiter } from "../limits/limiter.ts";
import { describeError } from "../support/log.ts";
import { CLOSE } from "./close-codes.ts";
import { type Member, RoomMembers } from "./members.ts";
import { send, sendError } from "./outbox.ts";
import type { HostPeer, Peer, RoomConnection, ViewerPeer } from "./peers.ts";
import { type LeaseServices, RelayLeases } from "./relay-leases.ts";
import { concernsSession, findSession, withoutSession, withSession } from "./viewer-sessions.ts";

const encoder = new TextEncoder();

export type RoomServices = LeaseServices & {
  routes: readonly Route[];
  routeTimeoutMs: number;
  limiter: RateLimiter;
  machineIssuers: (machineId: string) => Promise<string[] | null>;
  machineSeen: (machineId: string, at: number) => Promise<void>;
};
type ServerReady = v.InferOutput<typeof ServerReadySchema>;
type SessionRequest = v.InferOutput<typeof SessionRequestSchema>;

export class SignalingRoom {
  readonly #services: RoomServices;
  readonly #members: RoomMembers;
  readonly #leases: RelayLeases;

  constructor(services: RoomServices, connections: () => Iterable<RoomConnection>) {
    this.#services = services;
    this.#members = new RoomMembers(connections, services.clock);
    this.#leases = new RelayLeases(services);
  }

  async join(connection: RoomConnection): Promise<void> {
    const { id, role, machineId } = connection.peer;
    if (role === "host") this.#replaceHosts(id);
    let issuers: string[] | null;
    try {
      issuers = await this.#services.machineIssuers(machineId);
    } catch (error) {
      const message = "reading the machine's issuers failed";
      this.#services.log({ level: "error", message, machineId, error: describeError(error) });
      connection.close(CLOSE.failed.code, CLOSE.failed.reason);
      return;
    }
    const joined = this.#members.find(id);
    if (!joined) return;
    const { peer } = joined;
    if (!issuers || (peer.role === "viewer" && !issuers.includes(peer.issuer))) {
      joined.close(CLOSE.removed.code, CLOSE.removed.reason);
    } else if (peer.role === "host") {
      await this.#admitHost({ connection: joined, peer }, issuers);
    } else {
      joined.savePeer({ ...peer, ready: true });
      this.#sendReady(joined, { hostOnline: this.hostOnline() });
    }
  }

  async receive(
    connection: RoomConnection,
    data: string | ArrayBuffer | Uint8Array,
  ): Promise<void> {
    const { peer } = connection;
    if (!this.#members.find(peer.id)?.peer.ready) return;
    if (typeof data !== "string") {
      connection.close(CLOSE.unsupportedData.code, CLOSE.unsupportedData.reason);
    } else if (data === "ping") {
      this.#pong(connection);
    } else if (encoder.encode(data).length > MAX_MESSAGE_BYTES) {
      connection.close(CLOSE.messageTooLarge.code, CLOSE.messageTooLarge.reason);
    } else if (peer.role === "host") {
      await this.#receiveFromHost(connection, data);
    } else {
      await this.#receiveFromViewer({ connection, peer }, data);
    }
  }

  async leave(peer: Peer): Promise<void> {
    if (peer.role === "viewer") {
      await this.#releaseAll(peer);
    } else if (!this.#members.hosts().some((host) => host.peer.id !== peer.id)) {
      this.#announceHost(false);
      await this.#recordSeen(peer.machineId);
    }
  }

  hostOnline(): boolean {
    return this.#members.liveHost() !== undefined;
  }

  async disconnectAll(): Promise<void> {
    await this.#disconnect(() => true);
  }

  async disconnectIssuer(issuer: string): Promise<void> {
    for (const { connection, peer } of this.#members.hosts()) {
      if (peer.ready) {
        send(connection, { type: "server.revoked", issuer });
      } else {
        const revokedBeforeReady = [...peer.revokedBeforeReady, issuer];
        connection.savePeer({ ...peer, revokedBeforeReady });
      }
    }
    await this.#disconnect((peer) => peer.role === "viewer" && peer.issuer === issuer);
  }

  async #admitHost(
    { connection, peer }: Member<HostPeer>,
    admitted: readonly string[],
  ): Promise<void> {
    connection.savePeer({ ...peer, ready: true, revokedBeforeReady: [] });
    const issuers = admitted.filter((issuer) => !peer.revokedBeforeReady.includes(issuer));
    this.#sendReady(connection, { hostOnline: true, issuers });
    this.#announceHost(true);
    await this.#recordSeen(peer.machineId);
  }

  #sendReady(connection: RoomConnection, state: Pick<ServerReady, "hostOnline" | "issuers">): void {
    const { role, machineId } = connection.peer;
    const { routes, routeTimeoutMs } = this.#services;
    send(connection, {
      type: "server.ready",
      role,
      machineId,
      routes: [...routes],
      routeTimeoutMs,
      ...state,
    });
  }

  async #disconnect(matches: (peer: Peer) => boolean): Promise<void> {
    const removed = this.#members.all().filter(({ peer }) => matches(peer));
    await Promise.all(
      removed.map(async (connection) => {
        const { peer } = connection;
        if (peer.role === "viewer") connection.savePeer({ ...peer, sessions: [] });
        connection.close(CLOSE.removed.code, CLOSE.removed.reason);
        if (peer.role === "viewer") await this.#releaseAll(peer);
      }),
    );
  }

  #replaceHosts(newestId: string): void {
    for (const { connection, peer } of this.#members.hosts()) {
      if (peer.id !== newestId) connection.close(CLOSE.replaced.code, CLOSE.replaced.reason);
    }
  }

  #pong(connection: RoomConnection): void {
    const { peer } = connection;
    if (peer.role === "host") {
      connection.savePeer({ ...peer, pingedAt: this.#services.clock.now().getTime() });
    }
    connection.send("pong");
  }

  async #receiveFromHost(connection: RoomConnection, text: string): Promise<void> {
    const message = parseMessage(FromHost, text);
    if (!message) {
      sendError(connection, "bad-message");
      return;
    }
    const viewer = this.#members.viewerOf(message.sessionId);
    const session = viewer && findSession(viewer.peer, message.sessionId);
    if (!session || !concernsSession(session, message)) return;
    send(viewer.connection, message);
    if (message.type === "session.end" || message.type === "session.reject") {
      await this.#endSession(viewer, message.sessionId);
    }
  }

  async #receiveFromViewer(viewer: Member<ViewerPeer>, text: string): Promise<void> {
    const message = parseMessage(FromViewer, text);
    if (!message) {
      sendError(viewer.connection, "bad-message");
    } else if (message.type === "session.request") {
      await this.#openSession(viewer, message);
    } else {
      const session = findSession(viewer.peer, message.sessionId);
      if (!session || !concernsSession(session, message)) return;
      const host = this.#members.liveHost();
      if (host) send(host.connection, message);
      if (message.type === "session.end") await this.#endSession(viewer, message.sessionId);
    }
  }

  async #openSession(
    { connection, peer }: Member<ViewerPeer>,
    request: SessionRequest,
  ): Promise<void> {
    const { sessionId, attempt } = request;
    const owner = this.#members.viewerOf(sessionId);
    const ownedByAnother = owner !== undefined && owner.peer.id !== peer.id;
    const current = findSession(peer, sessionId);
    if (ownedByAnother || (current && attempt <= current.attempt)) {
      sendError(connection, "bad-message", sessionId);
      return;
    }
    const { peer: reserved, dropped } = withSession(peer, { id: sessionId, attempt, lease: null });
    connection.savePeer(reserved);
    await Promise.all([
      this.#startSession(reserved, request),
      ...dropped.map(({ lease }) => this.#leases.release(lease, peer.userHash)),
    ]);
  }

  async #startSession(reserved: ViewerPeer, request: SessionRequest): Promise<void> {
    const refusal = await this.#offerRoute(reserved, request);
    if (!refusal) return;
    const viewer = this.#members.viewerAt(reserved.id, request.sessionId, request.attempt);
    if (!viewer) return;
    viewer.connection.savePeer(withoutSession(viewer.peer, request.sessionId));
    sendError(viewer.connection, refusal, request.sessionId);
  }

  async #offerRoute(
    { id: viewerId, userHash }: ViewerPeer,
    request: SessionRequest,
  ): Promise<ServerErrorCode | null> {
    const { sessionId, attempt, route } = request;
    if (!this.hostOnline()) return "host-offline";
    if (!this.#services.routes.includes(route)) return "route-unavailable";
    if (!(await this.#services.limiter.consume("session-request", userHash))) return "rate-limited";
    const issued = await this.#leases.issue(route, userHash);
    if (typeof issued === "string") return issued;

    const { iceServers, lease } = issued;
    const viewer = this.#members.viewerAt(viewerId, sessionId, attempt);
    const host = this.#members.liveHost();
    if (!viewer || !host) {
      await this.#leases.release(lease, userHash);
      return viewer ? "host-offline" : null;
    }
    viewer.connection.savePeer(withSession(viewer.peer, { id: sessionId, attempt, lease }).peer);
    const relayOnly = isRelayRoute(route);
    send(viewer.connection, {
      type: "session.ice",
      sessionId,
      attempt,
      route,
      relayOnly,
      iceServers,
    });
    send(host.connection, { ...request, iceServers });
    return null;
  }

  async #endSession({ connection, peer }: Member<ViewerPeer>, sessionId: string): Promise<void> {
    const session = findSession(peer, sessionId);
    if (!session) return;
    connection.savePeer(withoutSession(peer, sessionId));
    await this.#leases.release(session.lease, peer.userHash);
  }

  async #releaseAll(peer: ViewerPeer): Promise<void> {
    await Promise.all(peer.sessions.map(({ lease }) => this.#leases.release(lease, peer.userHash)));
  }

  #announceHost(hostOnline: boolean): void {
    for (const { connection, peer } of this.#members.viewers()) {
      if (peer.ready) send(connection, { type: "server.presence", hostOnline });
    }
  }

  async #recordSeen(machineId: string): Promise<void> {
    const { clock, log, machineSeen } = this.#services;
    try {
      await machineSeen(machineId, clock.now().getTime());
    } catch (error) {
      const message = "recording machine activity failed";
      log({ level: "error", message, machineId, error: describeError(error) });
    }
  }
}
