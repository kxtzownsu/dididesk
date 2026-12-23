import { type LucideIcon, Monitor, Settings } from "lucide-react";

type Section = { href: string; label: string; icon: LucideIcon };

export const SECTIONS: readonly Section[] = [
  { href: "/", label: "Machines", icon: Monitor },
  { href: "/settings", label: "Settings", icon: Settings },
];
