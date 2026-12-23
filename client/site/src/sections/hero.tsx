import { buttonClass } from "@opendesk/ui";
import type { SiteConfig } from "../../site.config.ts";
import desk1119 from "../art/desk-1119.png";
import desk330 from "../art/desk-330.png";
import desk690 from "../art/desk-690.png";
import desk840 from "../art/desk-840.png";
import { Island } from "../components/island.tsx";

export function Hero({ site }: { site: SiteConfig }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-words shell">
        <h1 id="hero-title">
          Your computer, <span>in a browser tab</span>
        </h1>
        <p>
          OpenDesk is an open-source remote desktop. Control your own Mac from a browser, run the
          server yourself, or put the viewer inside your product.
        </p>
        <div className="hero-actions">
          <a href={site.dashboardUrl} className={buttonClass({ variant: "primary", size: "lg" })}>
            Open the dashboard
          </a>
          <a href="#self-host" className={buttonClass({ variant: "secondary", size: "lg" })}>
            Host it yourself
          </a>
        </div>
      </div>
      <div className="hero-stage">
        <picture className="hero-desk">
          <source media="(min-width: 1200px)" srcSet={desk1119} width={2160} height={990} />
          <source media="(min-width: 900px)" srcSet={desk840} width={1500} height={990} />
          <source media="(min-width: 730px)" srcSet={desk690} width={1200} height={990} />
          <img src={desk330} width={780} height={930} alt="" />
        </picture>
        <Island name="viewer" id="viewer" className="hero-viewer" />
      </div>
    </section>
  );
}
