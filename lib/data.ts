
import { createClient } from "@/lib/supabase/server";
export async function getMyDashboard(userId: string) {
  const supabase = await createClient();
  const [{ data: profile }, { data: led }, { data: memberOf }, { data: attempts }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("teams").select("*").eq("leader_id", userId),
    supabase.from("team_members").select("team_id, role, status, teams(*)").eq("user_id", userId),
    supabase.from("quiz_attempts").select("*").eq("user_id", userId),
  ]);
  // members per led team
  const teams = led || [];
  let members: any[] = [];
  if (teams.length) {
    const { data } = await supabase.from("team_members").select("*, profiles:user_id(full_name,email)").in("team_id", teams.map((t:any)=>t.id));
    members = data || [];
  }
  const memberCounts: Record<string, number> = {};
  (members || []).filter((m:any)=>!m.status || m.status==="accepted").forEach((m:any)=>{ memberCounts[m.team_id] = (memberCounts[m.team_id]||0)+1; });
  (memberOf||[]).filter((m:any)=>m.status!=="pending").forEach((m:any)=>{ const tid=m.team_id; if(tid && memberCounts[tid]===undefined) memberCounts[tid]=0; });
  // if I'm a member (not leader) my own accepted membership should count too
  (memberOf||[]).filter((m:any)=>m.status==="accepted").forEach((m:any)=>{ const tid=m.team_id; if(tid && memberCounts[tid]===undefined) memberCounts[tid]=1; });
  // accepted counts for teams where I'm a member (not leader)
  const memberTeamIds = [...new Set((memberOf||[]).filter((m:any)=>m.status==="accepted").map((m:any)=>m.team_id).filter(Boolean))];
  if (memberTeamIds.length) {
    const { data: allMembers } = await supabase.from("team_members").select("team_id").in("team_id", memberTeamIds).eq("status","accepted");
    (allMembers||[]).forEach((m:any)=>{ memberCounts[m.team_id] = (memberCounts[m.team_id]||0)+1; });
  }
  const pendingInvites = (memberOf||[]).filter((m:any)=>m.status==="pending");
  // names-only rosters for every team I belong to (leader or accepted member)
  const myTeamIds = [...new Set([...(teams||[]).map((t:any)=>t.id), ...(memberOf||[]).filter((m:any)=>m.status==="accepted").map((m:any)=>m.team_id).filter(Boolean)])];
  const rosters: Record<string, any[]> = {};
  for (const tid of myTeamIds) {
    const { data: rows, error } = await supabase.rpc("get_team_roster", { tid });
    if (!error && rows) rosters[tid] = rows as any[];
  }
  return { profile, ledTeams: teams, memberOf: memberOf || [], attempts: attempts || [], members, memberCounts, pendingInvites, rosters };
}
export async function getEventQuestions(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("student_questions" as any).select("*").eq("event_slug", slug).order("sort_order", { ascending: true });
  return data || [];
}
