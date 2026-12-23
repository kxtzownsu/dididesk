import type { SiteConfig } from "../../site.config.ts";
import { Island } from "../components/island.tsx";
import { SiteFooter } from "../components/site-footer.tsx";
import { SiteHeader } from "../components/site-header.tsx";
import { Embed } from "../sections/embed.tsx";
import { Hero } from "../sections/hero.tsx";
import { Phone } from "../sections/phone.tsx";
import { Platforms } from "../sections/platforms.tsx";
import { SelfHost } from "../sections/self-host.tsx";

export function Home({ site }: { site: SiteConfig }) {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader site={site} />
      <main id="main">
        <Hero site={site} />
        <div className="cards shell">
          <Phone />
          <Island name="routes" id="route-demo" />
          <SelfHost site={site} />
          <Embed site={site} />
          <Platforms site={site} />
        </div>
      </main>
      <SiteFooter site={site} />
    </>
  );
}
