import { Wordmark } from "../src";
import { Brand } from "./sections/brand";
import { Buttons } from "./sections/buttons";
import { Charts } from "./sections/charts";
import { Dithers } from "./sections/dithers";
import { Forms } from "./sections/forms";
import { Panels } from "./sections/panels";
import { Statuses } from "./sections/status";
import { Tokens } from "./sections/tokens";

export function Gallery() {
  return (
    <main className="gallery">
      <header className="gallery-header">
        <Wordmark />
        <h1>UI gallery</h1>
      </header>
      <Panels />
      <Dithers />
      <Buttons />
      <Forms />
      <Statuses />
      <Charts />
      <Tokens />
      <Brand />
    </main>
  );
}
