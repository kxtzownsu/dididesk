import { LayoutGrid, type LucideIcon, Settings } from "lucide-react";

type Destination = { href: string; label: string };

export const SECTIONS: readonly (Destination & { icon: LucideIcon })[] = [
  { href: "/", label: "Machines", icon: LayoutGrid },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const DESTINATIONS: readonly Destination[] = [
  ...SECTIONS,
  { href: "/pair", label: "Pair a machine" },
];
