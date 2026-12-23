import { fromBase64Url, toBase64Url, utf8 } from "./encoding.ts";

export async function deriveKey(
  input: Uint8Array<ArrayBuffer>,
  salt: string,
  info: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", input, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: utf8(salt), info: utf8(info) },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function importMacKey(key: Uint8Array<ArrayBuffer>, usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

export async function mac(key: Uint8Array<ArrayBuffer>, parts: readonly string[]): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await importMacKey(key, "sign"),
    utf8(parts.join("\n")),
  );
  return toBase64Url(new Uint8Array(signature));
}

export async function verifyMac(
  key: Uint8Array<ArrayBuffer>,
  parts: readonly string[],
  proof: string,
): Promise<boolean> {
  try {
    return await crypto.subtle.verify(
      "HMAC",
      await importMacKey(key, "verify"),
      fromBase64Url(proof),
      utf8(parts.join("\n")),
    );
  } catch {
    return false;
  }
}
