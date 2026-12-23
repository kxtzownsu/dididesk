import { Wordmark } from "@dididesk/ui";
import type { SiteConfig } from "../../site.config.ts";

export function SiteFooter({ site }: { site: SiteConfig }) {
  const source = `${site.githubUrl}/blob/main`;
  return (
    <footer className="site-footer shell">
      <Wordmark size="sm" />
      <ul>
        <li>
          <a href={site.githubUrl}>Source</a>
        </li>
        <li>
          <a href={`${source}/docs/protocol.md`}>Protocol</a>
        </li>
        <li>
          <a href={`${site.githubUrl}/issues`}>Report a problem</a>
        </li>
        <li>
          <a href={`${source}/LICENSE`}>Apache-2.0 license</a>
        </li>
      </ul>
    </footer>
  );
}
