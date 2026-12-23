import { Button, Logo } from "@dididesk/ui";
import { LogOut, Search } from "lucide-react";
import { Link } from "../link.tsx";
import { SECTIONS } from "./navigation.ts";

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
          {SECTIONS.map(({ href, label, icon: Icon }) => (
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
