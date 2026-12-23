import { describe, expect, test } from "bun:test";
import { createSite, grantRequest, machine } from "./support/site.ts";

describe("a visitor who is not signed in", () => {
  test("is refused on every account route", async () => {
    const site = await createSite();
    const stranger = site.visitor();
    const owned = machine("studio");
    site.machines.save("ada", owned);
    const path = `/api/machines/${owned.machineId}`;

    const responses = await Promise.all([
      stranger.request("GET", "/api/me"),
      stranger.request("GET", "/api/machines"),
      stranger.request("POST", "/api/machines", { code: "AAAAA-AAAAA-AAAAA-AAAAA" }),
      stranger.request("POST", `${path}/grant`, grantRequest),
      stranger.request("DELETE", path),
    ]);

    expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401, 401]);
    expect(site.machines.owns("ada", owned.machineId)).toBe(true);
  });

  test("gets no session from a wrong password", async () => {
    const site = await createSite();
    const stranger = site.visitor();

    const response = await stranger.request("POST", "/api/login", {
      name: "ada",
      password: "grace-demo-password",
    });

    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe("a signed-in user without a paid plan", () => {
  test("gets no grant, even for a computer in their account", async () => {
    const site = await createSite();
    const grace = await site.signedIn("grace");
    const owned = machine("laptop");
    site.machines.save("grace", owned);

    const response = await grace.request(
      "POST",
      `/api/machines/${owned.machineId}/grant`,
      grantRequest,
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Your plan does not include remote access" });
  });

  test("cannot pair a computer", async () => {
    const site = await createSite();
    const grace = await site.signedIn("grace");

    const response = await grace.request("POST", "/api/machines", {
      code: "AAAAA-AAAAA-AAAAA-AAAAA",
    });

    expect(response.status).toBe(403);
  });
});

describe("the session cookie", () => {
  test("is hidden from scripts and from other sites", async () => {
    const site = await createSite();

    const response = await site.visitor().request("POST", "/api/login", {
      name: "ada",
      password: "ada-demo-password",
    });

    const [cookie = ""] = response.headers.getSetCookie();
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
  });

  test("stops working after signing out", async () => {
    const site = await createSite();
    const ada = await site.signedIn("ada");
    const replay = await site.signedIn("ada");

    await replay.request("POST", "/api/logout");
    const after = await replay.request("GET", "/api/me");
    const other = await ada.request("GET", "/api/me");

    expect(after.status).toBe(401);
    expect(other.status).toBe(200);
  });
});
