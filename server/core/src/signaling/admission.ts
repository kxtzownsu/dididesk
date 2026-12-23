import { randomId, readIssuer, verifyGrant, verifyHostToken } from "@opendesk/grants";
import { Id } from "@opendesk/protocol";
import * as v from "valibot";
import type { Database } from "../database/database.ts";
import { ApiFailure } from "../http/failure.ts";
import { isDeviceOf } from "../store/devices.ts";
import { findMachine, type MachineRecord } from "../store/machines.ts";
import type { Clock } from "../support/clock.ts";
import { sha256 } from "../support/secrets.ts";
import type { HostPeer, Peer, ViewerPeer } from "./peers.ts";

export type AdmissionRequest = {
  machineId: string;
  role: string | undefined;
  token: string | null;
};
type AdmissionServices = { database: Database; clock: Clock; publicOrigin: string };

export async function admit(
  services: AdmissionServices,
  { machineId, role, token }: AdmissionRequest,
): Promise<Peer> {
  if (role !== "host" && role !== "viewer") {
    throw new ApiFailure("bad-request", "role must be host or viewer");
  }
  if (!token) throw new ApiFailure("unauthorized", "a signaling token is required");
  const machine = v.is(Id, machineId) ? await findMachine(services.database, machineId) : null;
  if (!machine) throw new ApiFailure("not-found", "no such machine");
  return role === "host"
    ? admitHost(services, machine, token)
    : admitViewer(services, machine, token);
}

async function admitHost(
  { clock, publicOrigin }: AdmissionServices,
  machine: MachineRecord,
  token: string,
): Promise<HostPeer> {
  const now = clock.now();
  const claims = await verifyHostToken(token, machine.hostKey, publicOrigin, { now });
  if (claims?.mid !== machine.id) throw new ApiFailure("unauthorized", "invalid host token");
  return {
    role: "host",
    id: randomId(),
    machineId: machine.id,
    ready: false,
    revokedBeforeReady: [],
    pingedAt: now.getTime(),
  };
}

async function admitViewer(
  { database, clock }: AdmissionServices,
  machine: MachineRecord,
  token: string,
): Promise<ViewerPeer> {
  const now = clock.now();
  const issuer = readIssuer(token);
  const claims = issuer ? await verifyGrant(token, issuer, machine.id, { now }) : null;
  if (!issuer || !claims) throw new ApiFailure("unauthorized", "invalid grant");
  const user = await trustedUser(database, machine, issuer, claims.sub);
  if (!user) throw new ApiFailure("forbidden", "this machine does not trust the grant's issuer");
  return {
    role: "viewer",
    id: randomId(),
    machineId: machine.id,
    ready: false,
    issuer,
    userHash: await sha256(user),
    sessions: [],
  };
}

async function trustedUser(
  database: Database,
  machine: MachineRecord,
  issuer: string,
  subject: string,
): Promise<string | null> {
  if (machine.projectKey !== null) {
    return machine.projectKey === issuer ? `project\n${issuer}\n${subject}` : null;
  }
  if (machine.ownerId === null) return null;
  return (await isDeviceOf(database, machine.ownerId, issuer)) ? `user\n${machine.ownerId}` : null;
}
