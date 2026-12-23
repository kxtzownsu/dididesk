import { fingerprint, signingKeyFromSeed, toBase64Url } from "@dididesk/grants";

const seed = crypto.getRandomValues(new Uint8Array(32));
const { publicKey } = await signingKeyFromSeed(seed);

console.log(`DIDIDESK_PROJECT_KEY=${toBase64Url(seed)}`);
console.error(`Fingerprint, shown on each computer you pair: ${await fingerprint(publicKey)}`);
console.error(`Public key to register in the Dididesk dashboard: ${publicKey}`);
