import { AppWindow, Server } from "lucide-react";
import type { SiteConfig } from "../../site.config.ts";
import { CodeBlock } from "../components/code-block.tsx";
import { Section } from "../components/section.tsx";
import { HostApp } from "../embed/host-app.tsx";
import { PAGE_SAMPLE, SERVER_SAMPLE } from "../embed/samples.ts";

export function Embed({ site }: { site: SiteConfig }) {
  return (
    <Section
      id="embed"
      title="Put it inside your own product"
      lead="Keep your own accounts. Your backend signs a pass when someone may connect, and the viewer goes wherever you render it."
      figure={<HostApp />}
    >
      <div className="embed-grid">
        <CodeBlock id="page" icon={<AppWindow />} title="In your page" code={PAGE_SAMPLE} />
        <CodeBlock id="server" icon={<Server />} title="On your server" code={SERVER_SAMPLE} />
      </div>
      <p className="section-note">
        There&apos;s also a plain TypeScript client if you don&apos;t use React. The packages
        aren&apos;t on npm yet, so build them from{" "}
        <a href={`${site.githubUrl}/tree/main/client`}>the repository</a>.
      </p>
    </Section>
  );
}
