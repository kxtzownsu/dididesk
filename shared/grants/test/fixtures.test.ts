import { expect, test } from "bun:test";
import { buildFixtures, readFixture, serializeFixture } from "../scripts/generate-fixtures.ts";

test("fixtures on disk match the generator", async () => {
  for (const [name, value] of Object.entries(await buildFixtures())) {
    expect(await readFixture(name), name).toBe(serializeFixture(value));
  }
});
