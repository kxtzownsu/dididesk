import { describe, expect, test } from "bun:test";
import { createSite, grantRequest, machine } from "./support/site.ts";

describe("a computer the user does not own", () => {
  test("gets no grant and cannot be removed", async () => {
    const site = await createSite();
    const ada = await site.signedIn("ada");
    const theirs = machine("laptop");
    site.machines.save("grace", theirs);
    const unknown = machine("nobody");

    for (const { machineId } of [theirs, unknown]) {
      const grant = await ada.request("POST", `/api/machines/${machineId}/grant`, grantRequest);
      const removal = await ada.request("DELETE", `/api/machines/${machineId}`);

      expect(grant.status).toBe(404);
      expect(removal.status).toBe(404);
    }
    expect(site.machines.owns("grace", theirs.machineId)).toBe(true);
  });

  test("is not listed", async () => {
    const site = await createSite();
    const ada = await site.signedIn("ada");
    site.machines.save("grace", machine("laptop"));

    const response = await ada.request("GET", "/api/machines");

    expect(await response.json()).toEqual([]);
  });
});
