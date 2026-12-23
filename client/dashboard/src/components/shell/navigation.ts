import { LayoutGrid, type LucideIcon, Plus, Settings } from "lucide-react";

export type Destination = { href: string; label: string; icon: LucideIcon };

export const DESTINATIONS: readonly Destination[] = [
  { href: "/", label: "Machines", icon: LayoutGrid },
  { href: "/pair", label: "Pair a machine", icon: Plus },
  { href: "/settings", label: "Settings", icon: Settings },
];
