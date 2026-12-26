
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
// Service-role client for scoring. Server-only. Falls back to publishable key if secret not set.
export async function createAdminClient() {
  const cookieStore = await cookies();
  const key = process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    cookies: { getAll() { return cookieStore.getAll(); }, setAll() {} },
    auth: { persistSession: false },
  });
}
