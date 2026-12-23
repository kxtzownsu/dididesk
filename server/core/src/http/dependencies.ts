import type { PasswordHasher } from "../auth/passwords.ts";
import type { RoomDependencies } from "../signaling/services.ts";
import type { SignalingHub } from "../signaling/hub.ts";

export type AppDependencies = RoomDependencies & {
  hub: SignalingHub;
  passwords: PasswordHasher;
  clientAddress: (request: Request) => string;
  dashboard: (request: Request) => Promise<Response>;
};
