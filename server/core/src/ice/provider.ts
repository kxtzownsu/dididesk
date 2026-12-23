import type { IceServer, Route } from "@dididesk/protocol";

export type IceLease = { iceServers: IceServer[]; revocation: string | null };
export type IceProvider = {
  issue(userHash: string): Promise<IceLease>;
  revoke?(revocation: string): Promise<void>;
};
export type IceProviders = Partial<Record<Route, IceProvider>>;
