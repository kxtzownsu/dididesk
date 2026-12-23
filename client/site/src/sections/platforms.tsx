import { buttonClass, Status } from "@dididesk/ui";
import { Hammer } from "lucide-react";
import type { SiteConfig } from "../../site.config.ts";
import appGlow from "../art/app.png";
import { Card } from "../components/card.tsx";
import macApp from "../pictures/mac-app.webp";

const SYSTEMS = [
  { name: "macOS", tone: "ok", word: "Works today" },
  { name: "Windows", tone: "idle", word: "Planned" },
  { name: "Linux", tone: "idle", word: "Planned" },
] as const;

export function Platforms({ site }: { site: SiteConfig }) {
  return (
    <Card
      id="platforms"
      title="Macs first"
      line="This is early software, and for now you build the Mac app yourself"
      action={
        <a
          href={`${site.githubUrl}#the-host-app`}
          className={buttonClass({ variant: "secondary", size: "sm" })}
        >
          <Hammer size={16} aria-hidden="true" />
          Build the Mac app
        </a>
      }
    >
      <div className="stage platforms-stage">
        <img className="stage-glow" src={appGlow} width={960} height={303} loading="lazy" alt="" />
        <img
          className="platforms-app"
          src={macApp}
          width={840}
          height={486}
          loading="lazy"
          alt="The Dididesk app on a Mac, with a browser connected to it"
        />
      </div>
      <ul className="platforms-list">
        {SYSTEMS.map(({ name, tone, word }) => (
          <li key={name}>
            <strong>{name}</strong>
            <Status tone={tone}>{word}</Status>
          </li>
        ))}
      </ul>
    </Card>
  );
}
