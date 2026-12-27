import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// This client bypasses RLS and must only be used from trusted server code.
// Fail closed: never silently fall back to the public/publishable key.
export async function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    throw new Error("Server-side Supabase secret is not configured. Set SUPABASE_SECRET_KEY.");
  }
  return createSupabaseClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "X-Client-Info": "eweekend-server" } },
  });
}
