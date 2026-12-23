import { expect, test } from "bun:test";
import { scryptPasswords } from "../src/auth/passwords.ts";

test("hashes are salted, carry their cost and verify", async () => {
  const [first, second] = await Promise.all([
    scryptPasswords.hash("hunter2"),
    scryptPasswords.hash("hunter2"),
  ]);
  expect(first).toMatch(/^scrypt\$16384\$8\$5\$[\w-]{22}\$[\w-]{43}$/);
  expect(first).not.toBe(second);
  expect(await scryptPasswords.verify({ hash: first, password: "hunter2" })).toBe(true);
  expect(await scryptPasswords.verify({ hash: first, password: "hunter3" })).toBe(false);
});

test("a hash in another format is an error, not a mismatch", async () => {
  const attempt = { hash: "salt:key", password: "hunter2" };
  await expect(scryptPasswords.verify(attempt)).rejects.toThrow("unknown format");
});
