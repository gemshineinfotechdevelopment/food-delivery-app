import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let cachedKey = "";

export function getSupabaseConfig(): {
  url: string;
  key: string;
  anonKey: string;
  configured: boolean;
} {
  const url = (
    process.env.SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    ""
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const key = serviceKey || anonKey;

  const configured =
    /^https?:\/\//i.test(url) &&
    key.length > 0 &&
    !url.includes("<your-") &&
    !key.includes("<your-");

  return { url, key, anonKey, configured };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function getSupabaseServerClient(): SupabaseClient | null {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;

  const cacheSignature = `${url}::${key}`;
  if (!cachedClient || cachedKey !== cacheSignature) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKey = cacheSignature;
  }

  return cachedClient;
}

/**
 * Returns a fresh stateless Supabase client for per-request user auth calls
 * (e.g. signInWithPassword / verifyOtp) so sessions never leak across requests.
 */
export function createSupabaseAuthClient(): SupabaseClient | null {
  const { url, anonKey, key, configured } = getSupabaseConfig();
  if (!configured) return null;

  return createClient(url, anonKey || key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
