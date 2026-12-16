// Admin access on this browser: open the game once with ?admin=<key> (or ?admin=off).
// The key is checked against its SHA-256 hash, so the key itself is not in the code.
const HASH = "06d7a239322942e924bcab4d0fa64bf5b105c2ca22f04f70224b9efe9587d0f8";
const KEY = "redbird.admin";

export function isAdmin(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Reads ?admin= from the address once, then removes it from the address bar. */
export async function adminFromUrl(): Promise<void> {
  try {
    const url = new URL(location.href);
    const key = url.searchParams.get("admin");
    if (key === null) return;
    url.searchParams.delete("admin");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (key === "off") {
      localStorage.removeItem(KEY);
      return;
    }
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (hex === HASH) localStorage.setItem(KEY, "1");
  } catch {
    /* no storage or no crypto: no admin */
  }
}
