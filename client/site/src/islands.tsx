import type { ComponentProps, ComponentType } from "react";
import { CopyButton } from "@opendesk/ui";
import { PassCheck } from "./access/pass-check.tsx";
import { RouteBoard } from "./routes/route-board.tsx";
import { RouteSettings } from "./selfhost/route-settings.tsx";
import { ViewerDemo } from "./viewer/viewer-demo.tsx";

const ISLANDS = {
  copy: CopyButton,
  pass: PassCheck,
  routes: RouteBoard,
  settings: RouteSettings,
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
