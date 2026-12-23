import { OpenDeskError } from "./errors.ts";

export function serverEndpoint(serverUrl: string | URL, path: string): URL {
  let base: URL;
  try {
    base = new URL(serverUrl);
  } catch (cause) {
    throw new OpenDeskError("invalid-options", "serverUrl is not an absolute URL", { cause });
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new OpenDeskError("invalid-options", "serverUrl must use http or https");
  }
  base.search = "";
  base.hash = "";
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  return new URL(path, base);
}

export function signalingEndpoint(serverUrl: string | URL, machineId: string): URL {
  const url = serverEndpoint(serverUrl, `api/signal/${machineId}`);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("role", "viewer");
  return url;
}
