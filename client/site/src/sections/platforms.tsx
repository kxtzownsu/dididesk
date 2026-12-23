import { Panel, Status } from "@dididesk/ui";
import type { SiteConfig } from "../../site.config.ts";
import platformsNarrow from "../art/platforms-narrow.png";
import platformsWide from "../art/platforms-wide.png";
import { Section } from "../components/section.tsx";

const SYSTEMS = [
  { name: "macOS", tone: "ok", word: "Works today" },
  { name: "Windows", tone: "idle", word: "Planned" },
  { name: "Linux", tone: "idle", word: "Planned" },
] as const;

const MISSING = [
  "Sound and a shared clipboard",
  "Reaching the login screen after a restart",
  "Signed installers",
];

export function Platforms({ site }: { site: SiteConfig }) {
  return (
    <Section
      id="status"
      title="One door is open so far"
      lead="Dididesk is early software. These are the computers you can control with it, from a current desktop browser."
    >
      <Panel as="div" className="platforms">
        <picture>
          <source media="(min-width: 730px)" srcSet={platformsWide} width={413} height={150} />
          <img src={platformsNarrow} width={164} height={100} loading="lazy" alt="" />
        </picture>
        <ul className="platform-list">
          {SYSTEMS.map(({ name, tone, word }) => (
            <li key={name}>
              <strong>{name}</strong>
              <Status tone={tone}>{word}</Status>
            </li>
          ))}
        </ul>
        <div className="platform-rest">
          <div>
            <h3>Not there yet</h3>
            <ul>
              {MISSING.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Yours to change</h3>
            <p>
              Everything is under the Apache-2.0 license: the Mac app, the server, the viewer and
              this page. <a href={site.githubUrl}>Read the source</a>, or open an issue if a door
              you need is still closed.
            </p>
          </div>
        </div>
      </Panel>
    </Section>
  );
}
