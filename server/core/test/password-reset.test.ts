import { expect, test } from "bun:test";
import { chooseAccount } from "../src/auth/password-reset.ts";

const ada = { id: "1", email: "ada@example.com" };
const bo = { id: "2", email: "bo@example.com" };

test("needs an email only when there are several accounts", () => {
  expect(chooseAccount([ada], undefined)).toBe(ada);
  expect(chooseAccount([ada, bo], "BO@example.com")).toBe(bo);
  expect(() => chooseAccount([ada, bo], undefined)).toThrow("several accounts");
  expect(() => chooseAccount([ada], "bo@example.com")).toThrow("no account uses bo@example.com");
  expect(() => chooseAccount([], undefined)).toThrow("no account yet");
});
