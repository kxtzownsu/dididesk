import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export type PasswordHasher = {
  hash(password: string): Promise<string>;
  verify(attempt: { hash: string; password: string }): Promise<boolean>;
};
type Cost = { N: number; r: number; p: number };

const COST: Cost = { N: 16_384, r: 8, p: 5 };
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const FORMAT = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/;

function derive(password: string, salt: Buffer, length: number, cost: Cost): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options = { ...cost, maxmem: 256 * cost.N * cost.r };
    scrypt(password.normalize("NFKC"), salt, length, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export const scryptPasswords: PasswordHasher = {
  async hash(password) {
    const salt = randomBytes(SALT_BYTES);
    const key = await derive(password, salt, KEY_BYTES, COST);
    const { N, r, p } = COST;
    return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");
  },
  async verify({ hash, password }) {
    const [, N, r, p, salt, key] = FORMAT.exec(hash) ?? [];
    if (!salt || !key) throw new Error("stored password hash has an unknown format");
    const expected = Buffer.from(key, "base64url");
    const cost = { N: Number(N), r: Number(r), p: Number(p) };
    const actual = await derive(password, Buffer.from(salt, "base64url"), expected.length, cost);
    return timingSafeEqual(actual, expected);
  },
};
