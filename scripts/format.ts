import { $ } from "bun";
import { clangFormat, goModules, nativeSources } from "./tools.ts";

await $`bun run prettier --write --log-level warn .`;
await $`gofmt -w ${await goModules()}`;

const sources = await nativeSources();
if (clangFormat && sources.length > 0) await $`${clangFormat} -i ${sources}`;
