
import { createClient } from "@/lib/supabase/server";
export async function getMyDashboard(userId: string) {
  const supabase = await createClient();
  const [{ data: profile }, { data: led }, { data: memberOf }, { data: attempts }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("teams").select("*").eq("leader_id", userId),
    supabase.from("team_members").select("team_id, role, teams(*)").eq("user_id", userId),
    supabase.from("quiz_attempts").select("*").eq("user_id", userId),
  ]);
  // members per led team
  const teams = led || [];
  let members: any[] = [];
  if (teams.length) {
    const { data } = await supabase.from("team_members").select("*, profiles:user_id(full_name,email)").in("team_id", teams.map((t:any)=>t.id));
    members = data || [];
  }
  return { profile, ledTeams: teams, memberOf: memberOf || [], attempts: attempts || [], members };
}
export async function getEventQuestions(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("student_questions" as any).select("*").eq("event_slug", slug).order("sort_order", { ascending: true });
  return data || [];
}
