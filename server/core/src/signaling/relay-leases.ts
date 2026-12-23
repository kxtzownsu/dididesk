import { isRelayRoute, type Route, type ServerErrorCode } from "@opendesk/protocol";
import type { IceLease, IceProviders } from "../ice/provider.ts";
import type { RelayUsage } from "../ice/usage.ts";
import type { Clock } from "../support/clock.ts";
import { describeError, type Log } from "../support/log.ts";
import type { RelayLease } from "./peers.ts";

export type LeaseServices = {
  iceProviders: IceProviders;
  relayUsage: RelayUsage | null;
  clock: Clock;
  log: Log;
};
export type IssuedLease = { iceServers: IceLease["iceServers"]; lease: RelayLease };
export type LeaseRefusal = Extract<ServerErrorCode, "route-unavailable" | "relay-limit">;

export class RelayLeases {
  readonly #services: LeaseServices;

  constructor(services: LeaseServices) {
    this.#services = services;
  }

  async issue(route: Route, userHash: string): Promise<IssuedLease | LeaseRefusal> {
    const { iceProviders, relayUsage, clock, log } = this.#services;
    const provider = iceProviders[route];
    if (!provider) return "route-unavailable";
    try {
      if (isRelayRoute(route) && (await relayUsage?.isExhausted(userHash, clock.now()))) {
        return "relay-limit";
      }
      const { iceServers, revocation } = await provider.issue(userHash);
      return { iceServers, lease: { route, startedAt: clock.now().getTime(), revocation } };
    } catch (error) {
      log({ level: "error", message: "ice route failed", route, error: describeError(error) });
      return "route-unavailable";
    }
  }

  async release(lease: RelayLease | null, userHash: string): Promise<void> {
    if (!lease || !isRelayRoute(lease.route)) return;
    await Promise.all([this.#revoke(lease), this.#recordUsage(lease, userHash)]);
  }

  async #revoke({ route, revocation }: RelayLease): Promise<void> {
    if (revocation === null) return;
    try {
      await this.#services.iceProviders[route]?.revoke?.(revocation);
    } catch (error) {
      const message = "revoking relay credentials failed";
      this.#services.log({ level: "error", message, route, error: describeError(error) });
    }
  }

  async #recordUsage({ route, startedAt }: RelayLease, userHash: string): Promise<void> {
    const { relayUsage, clock, log } = this.#services;
    if (!relayUsage) return;
    const now = clock.now();
    const seconds = Math.max(0, Math.ceil((now.getTime() - startedAt) / 1000));
    try {
      await relayUsage.record(userHash, seconds, now);
    } catch (error) {
      const message = "recording relay usage failed";
      log({ level: "error", message, route, error: describeError(error) });
    }
  }
}
