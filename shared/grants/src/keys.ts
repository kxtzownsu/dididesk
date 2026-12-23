import { fromBase64Url, toBase64Url } from "./encoding.ts";

const ALGORITHM = "Ed25519";
const PKCS8_PREFIX = Uint8Array.from([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

export type SigningKey = { publicKey: string; privateKey: CryptoKey };

function asKeyPair(generated: CryptoKey | CryptoKeyPair): CryptoKeyPair {
  if ("privateKey" in generated) return generated;
  throw new Error("runtime did not generate a key pair");
}

export async function generateSigningKey(options?: { extractable?: boolean }): Promise<SigningKey> {
  const pair = asKeyPair(
    await crypto.subtle.generateKey(ALGORITHM, options?.extractable ?? false, ["sign", "verify"]),
  );
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKey: toBase64Url(raw), privateKey: pair.privateKey };
}

export async function signingKeyFromSeed(seed: Uint8Array): Promise<SigningKey> {
  if (seed.length !== 32) throw new RangeError("Ed25519 seed must be 32 bytes");
  const encoded = new Uint8Array(PKCS8_PREFIX.length + seed.length);
  encoded.set(PKCS8_PREFIX);
  encoded.set(seed, PKCS8_PREFIX.length);
  const exportable = await crypto.subtle.importKey("pkcs8", encoded, ALGORITHM, true, ["sign"]);
  const jwk = await crypto.subtle.exportKey("jwk", exportable);
  if (!jwk.x) throw new Error("runtime did not derive an Ed25519 public key");
  const privateKey = await crypto.subtle.importKey("pkcs8", encoded, ALGORITHM, false, ["sign"]);
  return { publicKey: jwk.x, privateKey };
}

export function importPublicKey(publicKey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", fromBase64Url(publicKey), ALGORITHM, true, ["verify"]);
}

export async function signText(key: SigningKey, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.sign(ALGORITHM, key.privateKey, bytes)));
}

export async function verifyText(
  publicKey: string,
  signature: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  try {
    const key = await importPublicKey(publicKey);
    return await crypto.subtle.verify(ALGORITHM, key, fromBase64Url(signature), bytes);
  } catch {
    return false;
  }
}
