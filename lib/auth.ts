
import { createClient } from "@/lib/supabase/server";
export type Role = "student" | "admin" | "super_admin";
export async function getProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { user, profile: data as any, role: (data?.role as Role) || "student" };
}
export function isAdminRole(role?: string | null) { return role === "admin" || role === "super_admin"; }
