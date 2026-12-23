export const BASE32_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export const PAIRING_LOOKUP_LENGTH = 5;
export const PAIRING_CODE_LENGTH = 20;
export const RECOVERY_CODE_LENGTH = 26;
export const RECOVERY_BYTES = 16;

export type PairingCode = { lookup: string; secret: string };

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

function isBase32(text: string): boolean {
  return Array.from(text).every((character) => BASE32_ALPHABET.includes(character));
}

export function groupCode(code: string): string {
  return code.match(/.{1,5}/g)?.join("-") ?? "";
}

export function randomPairingCode(): PairingCode {
  const bytes = crypto.getRandomValues(new Uint8Array(PAIRING_CODE_LENGTH));
  const code = Array.from(bytes, (byte) => BASE32_ALPHABET[byte & 31]).join("");
  return {
    lookup: code.slice(0, PAIRING_LOOKUP_LENGTH),
    secret: code.slice(PAIRING_LOOKUP_LENGTH),
  };
}

export function parsePairingCode(input: string): PairingCode | null {
  const code = normalizeCode(input);
  if (code.length !== PAIRING_CODE_LENGTH || !isBase32(code)) return null;
  return {
    lookup: code.slice(0, PAIRING_LOOKUP_LENGTH),
    secret: code.slice(PAIRING_LOOKUP_LENGTH),
  };
}

export function encodeRecoveryCode(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_BYTES) throw new RangeError("recovery code needs 16 bytes");
  let value = bytes.reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n);
  let code = "";
  for (let index = 0; index < RECOVERY_CODE_LENGTH; index += 1) {
    code = BASE32_ALPHABET.charAt(Number(value & 31n)) + code;
    value >>= 5n;
  }
  return code;
}

export function decodeRecoveryCode(input: string): Uint8Array<ArrayBuffer> | null {
  const code = normalizeCode(input);
  if (code.length !== RECOVERY_CODE_LENGTH || !isBase32(code)) return null;
  let value = Array.from(code).reduce(
    (sum, c) => (sum << 5n) | BigInt(BASE32_ALPHABET.indexOf(c)),
    0n,
  );
  if (value >> 128n !== 0n) return null;
  const bytes = new Uint8Array(RECOVERY_BYTES);
  for (let index = RECOVERY_BYTES - 1; index >= 0; index -= 1) {
    bytes[index] = Number(value & 255n);
    value >>= 8n;
  }
  return bytes;
}
