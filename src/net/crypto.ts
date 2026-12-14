// Per-player end-to-end encryption for hidden hands: ECDH (P-256) → AES-GCM.
// Every message in a room is broadcast, so without this a curious friend could
// read your hand from the network tab.

export interface KeyPair {
  pair: CryptoKeyPair;
  pub: JsonWebKey;
}

export const cryptoOk = () => !!(globalThis.crypto && crypto.subtle);

export async function makeKeys(): Promise<KeyPair> {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
  const pub = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { pair, pub };
}

export async function deriveKey(mine: KeyPair, theirPub: JsonWebKey): Promise<CryptoKey> {
  const pub = await crypto.subtle.importKey("jwk", theirPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: pub }, mine.pair.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function seal(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return b64(iv) + "." + b64(ct);
}

export async function open(key: CryptoKey, sealed: string): Promise<string> {
  const [iv, ct] = sealed.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, key, unb64(ct));
  return new TextDecoder().decode(pt);
}
