import { describe, expect, test } from "bun:test";
import { createSite, grantRequest, machine } from "./support/site.ts";

const owned = machine("studio");
const path = `/api/machines/${owned.machineId}`;
const routes: [string, string, object | undefined][] = [
  ["POST", "/api/login", { name: "grace", password: "grace-demo-password" }],
  ["POST", "/api/logout", undefined],
  ["POST", "/api/machines", { code: "AAAAA-AAAAA-AAAAA-AAAAA" }],
  ["POST", `${path}/grant`, grantRequest],
  ["DELETE", path, undefined],
];

describe("a request from another site with the user's cookie", () => {
  for (const origin of ["https://attacker.example", "null", null]) {
    test(`is refused when the origin is ${origin ?? "missing"}`, async () => {
      const site = await createSite();
      const ada = await site.signedIn("ada");
      site.machines.save("ada", owned);

      for (const [method, route, body] of routes) {
        const response = await ada.request(method, route, body, origin);
        expect([route, response.status]).toEqual([route, 403]);
      }

      const account = await ada.request("GET", "/api/me");
      expect(await account.json()).toMatchObject({ name: "ada" });
      expect(site.machines.owns("ada", owned.machineId)).toBe(true);
    });
  }
});
