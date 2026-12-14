/**
 * Runs before the build. The Supabase key ends up in the public site, so only
 * the publishable key may be used. A secret key here stops the build.
 * The key itself is never printed.
 */
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const key = (process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "").trim();

function jwtRole(value) {
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function stop(message) {
  console.error(`check-backend-env: ${message}`);
  process.exit(1);
}

if (!url && !key) {
  console.log("check-backend-env: no backend set, Nearby keeps posts and accounts on the device.");
} else if (!url || !key) {
  stop("set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_KEY, or neither.");
} else if (!/^https:\/\/[a-z0-9]{8,40}\.supabase\.co$/.test(url)) {
  stop("NEXT_PUBLIC_SUPABASE_URL must look like https://<project>.supabase.co with nothing after it.");
} else if (key.startsWith("sb_secret_") || jwtRole(key) === "service_role") {
  stop("NEXT_PUBLIC_SUPABASE_KEY holds a secret key. Use the publishable key, and replace the secret key in Supabase since it was exposed to this build.");
} else if (key.length < 20 || /\s/.test(key)) {
  stop("NEXT_PUBLIC_SUPABASE_KEY does not look like a Supabase publishable key.");
} else {
  console.log("check-backend-env: Supabase backend set, shared accounts and posts are on.");
}
