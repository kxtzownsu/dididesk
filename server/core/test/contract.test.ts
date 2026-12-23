import { afterAll, beforeAll, describe, test } from "bun:test";
import { runServerContract } from "./contract/index.ts";
import { startBunServer } from "./support/bun-server.ts";

runServerContract({ describe, test, beforeAll, afterAll }, startBunServer);
