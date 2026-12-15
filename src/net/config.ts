// Where online tables meet. Aspadas shares its Supabase project with B-Side;
// only the public (publishable) key lives here, which is safe to ship to the
// browser. Set VITE_SUPABASE_URL and VITE_SUPABASE_KEY to point elsewhere.
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const SUPABASE = {
  url: env.VITE_SUPABASE_URL || "https://xrfgssobisrfuemvcqvs.supabase.co",
  key: env.VITE_SUPABASE_KEY || "sb_publishable_aeh9jHyyysSY3cbG7O4kdg_6oBw-kYC",
};

/** Channel names carry a version, so old clients never sit at a new table. */
export const CHANNEL_PREFIX = "aspadas-v1-";
