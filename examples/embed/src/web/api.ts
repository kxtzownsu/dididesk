import * as v from "valibot";
import { type Access, Account, Failure, GrantResponse, Machine, Machines } from "../shared/api.ts";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function send(method: string, path: string, body?: object): Promise<unknown> {
  const response = await fetch(path, {
    method,
    ...(body && {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (response.status === 204) return null;
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) return payload;
  const failure = v.safeParse(Failure, payload);
  const message = failure.success ? failure.output.error : "The request failed";
  throw new ApiError(response.status, message);
}

export async function loadAccount(): Promise<Account | null> {
  try {
    return v.parse(Account, await send("GET", "/api/me"));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function logIn(name: string, password: string): Promise<void> {
  await send("POST", "/api/login", { name, password });
}

export async function logOut(): Promise<void> {
  await send("POST", "/api/logout");
}

export async function listMachines(): Promise<Machine[]> {
  return v.parse(Machines, await send("GET", "/api/machines"));
}

export async function addMachine(code: string): Promise<Machine> {
  return v.parse(Machine, await send("POST", "/api/machines", { code }));
}

export async function removeMachine(machineId: string): Promise<void> {
  await send("DELETE", `/api/machines/${machineId}`);
}

export async function fetchGrant(
  machineId: string,
  viewerKey: string,
  access: Access,
): Promise<string> {
  const path = `/api/machines/${machineId}/grant`;
  return v.parse(GrantResponse, await send("POST", path, { viewerKey, access })).grant;
}
