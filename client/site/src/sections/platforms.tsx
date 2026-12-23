import { Status } from "@dididesk/ui";
import platformsNarrow from "../art/platforms-narrow.png";
import platformsWide from "../art/platforms-wide.png";
import { Card } from "../components/card.tsx";

const SYSTEMS = [
  { name: "macOS", tone: "ok", word: "Works today" },
  { name: "Windows", tone: "idle", word: "Planned" },
  { name: "Linux", tone: "idle", word: "Planned" },
] as const;

export function Platforms() {
  return (
    <Card
      id="platforms"
      title="Macs first"
      line="This is early software, and the Mac app isn't notarized yet"
    >
      <picture className="platforms-doors">
        <source media="(min-width: 720px)" srcSet={platformsWide} width={960} height={192} />
        <img src={platformsNarrow} width={328} height={120} loading="lazy" alt="" />
      </picture>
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
