/**
 * Where shared posts and accounts live. Both values are set when the site is built.
 * With either one missing, Nearby keeps everything on the device, as before.
 * The key is Supabase's publishable key, which is meant to be public: the database
 * rules in `supabase/schema.sql` decide what it may read and write.
 */
export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
export const SUPABASE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "").trim();

/** Only a Supabase project address is accepted, so a typo cannot send sign-ups elsewhere. */
export function isHostedConfig(url: string, key: string): boolean {
  // A secret key is refused here too. `scripts/check-backend-env.mjs` stops the build for one.
  if (key.startsWith("sb_secret_")) return false;
  return /^https:\/\/[a-z0-9]{8,40}\.supabase\.co$/.test(url) && key.length >= 20 && !/\s/.test(key);
}

export const HOSTED = isHostedConfig(SUPABASE_URL, SUPABASE_KEY);

/** Where the log-in is kept on the phone. "Clear local data" removes it, which logs this phone out. */
export const SESSION_KEY = "nearby-auth";
