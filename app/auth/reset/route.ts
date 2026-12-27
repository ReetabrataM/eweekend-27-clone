import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code") || undefined;
  const token_hash = searchParams.get("token_hash") || undefined;
  const type = searchParams.get("type") || undefined;
  const supabase = await createClient();
  if (code) { const { error } = await supabase.auth.exchangeCodeForSession(code); if (!error) redirect("/auth/reset-form"); }
  else if (token_hash && type) { const { error } = await supabase.auth.verifyOtp({ type: type as any, token_hash }); if (!error) redirect("/auth/reset-form"); }
  redirect("/login");
}