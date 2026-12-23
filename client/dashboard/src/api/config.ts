import type { ServerConfig } from "@opendesk/protocol";
import { request } from "./http.ts";

export const getServerConfig = () => request<ServerConfig>("GET", "/api/config");
