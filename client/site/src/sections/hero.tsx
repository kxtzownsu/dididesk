import { buttonClass } from "@dididesk/ui";
import type { SiteConfig } from "../../site.config.ts";
import deskMedium from "../art/desk-medium.png";
import deskNarrow from "../art/desk-narrow.png";
import deskWide from "../art/desk-wide.png";
import { Island } from "../components/island.tsx";

export function Hero({ site }: { site: SiteConfig }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-words shell">
        <h1 id="hero-title">
          Your Mac, <span>in a browser tab</span>
        </h1>
        <p>Free, open-source remote desktop for your own computers</p>
        <div className="hero-actions">
          <a href={site.dashboardUrl} className={buttonClass({ variant: "primary", size: "lg" })}>
            Open the dashboard
          </a>
          <a href={site.githubUrl} className={buttonClass({ variant: "secondary", size: "lg" })}>
            View on GitHub
          </a>
        </div>
      </div>
      <div className="hero-stage">
        <picture className="hero-desk">
          <source media="(min-width: 1008px)" srcSet={deskWide} width={2160} height={795} />
          <source media="(min-width: 768px)" srcSet={deskMedium} width={1200} height={795} />
          <img src={deskNarrow} width={780} height={699} alt="" />
        </picture>
        <Island name="viewer" id="viewer" className="hero-viewer" />
      </div>
    </section>
  );
}
