import assert from "node:assert/strict";
import { Machine } from "@opendesk/protocol";
import * as v from "valibot";
import { ApiClient, expectBody, expectError } from "../support/client.ts";
import { PASSWORD, randomEmail, signUp } from "../support/people.ts";
import type { Section } from "../support/server.ts";

const SIGN_IN = "/api/auth/sign-in/email";
const SIGN_UP = "/api/auth/sign-up/email";

export const accountSection: Section = ({ describe, test }, server) => {
  describe("accounts", () => {
    test("signs up, signs out and signs in again", async () => {
      const email = randomEmail();
      const client = new ApiClient(server());
      const created = await client.post(SIGN_UP, { name: "Ada", email, password: PASSWORD });
      assert.equal(created.status, 200, JSON.stringify(created.body));
      expectBody(await client.get("/api/machines"), 200, v.array(Machine));

      assert.equal((await client.post("/api/auth/sign-out", {})).status, 200);
      expectError(await client.get("/api/machines"), 401, "unauthorized");

      const wrong = await client.post(SIGN_IN, { email, password: `${PASSWORD}!` });
      assert.equal(wrong.status, 401);
      assert.equal((await client.post(SIGN_IN, { email, password: PASSWORD })).status, 200);
      expectBody(await client.get("/api/machines"), 200, v.array(Machine));
    });

    test("marks the session cookie as secure, http only and same site", async () => {
      const account = { name: "Ada", email: randomEmail(), password: PASSWORD };
      const { headers } = await new ApiClient(server()).post(SIGN_UP, account);
      const [cookie = ""] = headers.getSetCookie();
      assert.match(cookie, /^__Secure-/);
      for (const attribute of [/; HttpOnly/i, /; Secure/i, /; SameSite=Strict/i]) {
        assert.match(cookie, attribute);
      }
    });

    test("refuses cookie writes from another origin or without one", async () => {
      const client = await signUp(server());
      const key = "A".repeat(43);
      for (const origin of ["https://evil.example", "null", ""]) {
        const body = { key, label: "Laptop" };
        const reply = await client.request("POST", "/api/devices", { body, headers: { origin } });
        expectError(reply, 403, "forbidden");
      }
      assert.deepEqual((await client.get("/api/devices")).body, []);
    });

    test("refuses sign-in from another origin", async () => {
      const client = new ApiClient(server(), { origin: "https://evil.example" });
      const reply = await client.post(SIGN_IN, { email: randomEmail(), password: PASSWORD });
      expectError(reply, 403, "forbidden");
    });

    test("limits sign-in attempts from one address", async () => {
      const client = new ApiClient(server());
      const attempt = { email: randomEmail(), password: PASSWORD };
      const statuses: number[] = [];
      for (let count = 0; count < 25 && !statuses.includes(429); count += 1) {
        const reply = await client.post(SIGN_IN, attempt);
        statuses.push(reply.status);
        if (reply.status === 429) expectError(reply, 429, "rate-limited");
      }
      assert.equal(statuses[0], 401);
      assert.equal(statuses.at(-1), 429);
      const other = await new ApiClient(server()).post(SIGN_IN, attempt);
      assert.equal(other.status, 401);
    });
  });
};
