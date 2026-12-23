import { Inset, Panel, PanelHeader } from "@opendesk/ui";
import { Server } from "lucide-react";
import type { SiteConfig } from "../../site.config.ts";
import { Island } from "../components/island.tsx";
import { Section } from "../components/section.tsx";

export function SelfHost({ site }: { site: SiteConfig }) {
  const steps = [
    {
      text: "Get the source and create your settings file. The secrets are generated for you.",
      command: `git clone ${site.githubUrl}\ncd opendesk/deploy\nsh setup.sh`,
    },
    {
      text: "Put your domain and routes in the .env file.",
      command: null,
    },
    {
      text: "Start it. HTTPS certificates are set up on the first run.",
      command: "docker compose up -d --build",
    },
  ];
  return (
    <Section
      id="self-host"
      title="Run the whole thing yourself"
      lead="One small server with a domain is enough. It holds the accounts and introduces the two ends. Video and input never pass through it, only through a relay if you use one."
    >
      <div className="self-host-grid">
        <Panel as="div" className="steps">
          <PanelHeader icon={<Server />} title="Docker Compose" headingLevel={3} />
          <ol>
            {steps.map(({ text, command }) => (
              <li key={text}>
                <p>{text}</p>
                {command ? (
                  <Inset className="code">
                    <pre>
                      <code>{command}</code>
                    </pre>
                  </Inset>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="steps-note">
            The same server also runs on Cloudflare Workers, if you&apos;d rather not keep a machine
            running.
          </p>
        </Panel>
        <Island name="settings" id="route-settings" />
      </div>
    </Section>
  );
}
