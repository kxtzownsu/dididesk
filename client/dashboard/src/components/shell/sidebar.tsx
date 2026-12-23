import { Button, DitherThumb, Logo, Status } from "@dididesk/ui";
import { LogOut, Search } from "lucide-react";
import { useId } from "react";
import { useMachines } from "../../lib/machines.tsx";
import { Link } from "../link.tsx";
import { DESTINATIONS } from "./navigation.ts";

export type ShellProps = {
  name: string;
  email: string;
  pathname: string;
  onSignOut: () => void;
  onSearch: () => void;
};

export function Brand({ name }: { name: string }) {
  return (
    <span className="brand">
      <Logo size={22} />
      {name}
    </span>
  );
}

function MachineLinks({ pathname }: { pathname: string }) {
  const machines = useMachines().data?.machines ?? [];
  const headingId = useId();
  if (machines.length === 0) return null;
  return (
    <nav className="sidebar-machines" aria-labelledby={headingId}>
      <h2 id={headingId}>Your machines</h2>
      <ul>
        {machines.map((machine) => (
          <li key={machine.id}>
            <Link
              href={`/machines/${machine.id}`}
              className="nav-row"
              aria-current={pathname === `/machines/${machine.id}` ? "page" : undefined}
            >
              <DitherThumb seed={machine.id} size={22} />
              <span className="nav-label">{machine.name}</span>
              <Status tone={machine.online ? "ok" : "idle"}>
                {machine.online ? "Online" : "Offline"}
              </Status>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Sidebar({ name, email, pathname, onSignOut, onSearch }: ShellProps) {
  return (
    <div className="sidebar">
      <Link href="/" className="brand-link">
        <Brand name={name} />
      </Link>
      <button type="button" className="jump" onClick={onSearch}>
        <Search size={15} aria-hidden="true" />
        <span>Jump to</span>
        <kbd aria-hidden="true">{/Mac|iP/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <nav aria-label="Main">
        <ul>
          {DESTINATIONS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="nav-row"
                aria-current={pathname === href ? "page" : undefined}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="nav-label">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <MachineLinks pathname={pathname} />
      <div className="account-card">
        <span title={email}>{email}</span>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          icon={<LogOut size={15} aria-hidden="true" />}
          onClick={onSignOut}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}
