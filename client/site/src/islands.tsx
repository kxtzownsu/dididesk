import type { ComponentProps, ComponentType } from "react";
import { CopyButton } from "@opendesk/ui";
import { PhoneDemo } from "./phone/phone-demo.tsx";
import { RouteDemo } from "./routes/route-demo.tsx";
import { ViewerDemo } from "./viewer/viewer-demo.tsx";

const ISLANDS = {
  copy: CopyButton,
  phone: PhoneDemo,
  routes: RouteDemo,
  viewer: ViewerDemo,
};

export type IslandName = keyof typeof ISLANDS;
export type IslandProps<Name extends IslandName> = ComponentProps<(typeof ISLANDS)[Name]>;

export function isIslandName(name: string | undefined): name is IslandName {
  return name !== undefined && Object.hasOwn(ISLANDS, name);
}

export function islandComponent(name: IslandName): ComponentType<object> {
  return ISLANDS[name] as ComponentType<object>;
}
