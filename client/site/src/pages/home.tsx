import type { SiteConfig } from "../../site.config.ts";
import { SiteFooter } from "../components/site-footer.tsx";
import { SiteHeader } from "../components/site-header.tsx";
import { Access } from "../sections/access.tsx";
import { Embed } from "../sections/embed.tsx";
import { Hero } from "../sections/hero.tsx";
import { Platforms } from "../sections/platforms.tsx";
import { Routes } from "../sections/routes.tsx";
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
        <Routes />
        <Access />
        <Embed site={site} />
        <SelfHost site={site} />
        <Platforms site={site} />
      </main>
      <SiteFooter site={site} />
    </>
  );
}
