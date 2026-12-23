import { hydrateRoot } from "react-dom/client";
import { islandComponent, isIslandName } from "./islands.tsx";

for (const element of document.querySelectorAll<HTMLElement>("[data-island]")) {
  const { island, props = "{}" } = element.dataset;
  if (!isIslandName(island)) throw new Error(`No island is named ${island ?? ""}`);
  const Component = islandComponent(island);
  hydrateRoot(element, <Component {...(JSON.parse(props) as object)} />, {
    identifierPrefix: element.id,
  });
}
