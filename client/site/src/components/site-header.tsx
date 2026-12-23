import { buttonClass, Wordmark } from "@opendesk/ui";
import type { SiteConfig } from "../../site.config.ts";

const LINKS = [
  { href: "/#routes", label: "Routes" },
  { href: "/#access", label: "Access" },
  { href: "/#embed", label: "Embed" },
  { href: "/#self-host", label: "Self-host" },
  { href: "/#status", label: "Status" },
];

export function SiteHeader({ site }: { site: SiteConfig }) {
  return (
    <header className="site-header shell">
      <a href="/" className="site-home" aria-label={`${site.name} home`}>
        <Wordmark size="md" />
      </a>
      <nav aria-label="Sections">
        <ul>
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <a href={site.githubUrl} className={buttonClass({ variant: "secondary" })}>
        GitHub
      </a>
    </header>
  );
}
