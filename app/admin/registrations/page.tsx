import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { events } from "@/lib/events";


export const metadata = { title: "Admin · Registrations" };
export const instant = false;
export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: teams } = await supabase.from("teams").select("*, profiles:leader_id(full_name,email)").order("created_at",{ascending:false});
  const { data: attempts } = await supabase.from("quiz_attempts").select("*, profiles:user_id(full_name,email)").order("started_at",{ascending:false});
  const { data: members } = await supabase.from("team_members").select("*");
  const byTeam = new Map<string, any[]>();
  (members||[]).forEach((m:any)=>{ const a=byTeam.get(m.team_id)||[]; a.push(m); byTeam.set(m.team_id,a); });
  return <>
    <section className="panel"><h2>Teams & registrations</h2><div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Event</th><th>Team</th><th>Leader</th><th>Members</th><th>Created</th></tr></thead><tbody>
      {(teams||[]).map((t:any)=><tr key={t.id}><td>{events.find(e=>e.slug===t.event_slug)?.name||t.event_slug}</td><td>{t.name}</td><td>{t.profiles?.full_name||t.profiles?.email}</td><td>{(byTeam.get(t.id)||[]).length}</td><td>{new Date(t.created_at).toLocaleString()}</td></tr>)}
    </tbody></table></div>{!teams?.length?<p className="muted">No teams yet.</p>:null}</section>
    <section className="panel"><h2>Prelim attempts</h2><div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Student</th><th>Event</th><th>Status</th><th>Score</th><th>Browser flags</th><th>When</th></tr></thead><tbody>
      {(attempts||[]).map((a:any)=><tr key={a.id}><td>{a.profiles?.full_name||a.profiles?.email}</td><td>{a.event_slug}</td><td>{a.status}</td><td>{a.score!==null&&a.score!==undefined?`${a.score}/${a.total}`:"-"}</td><td>{a.violation_count ?? 0}</td><td>{new Date(a.submitted_at||a.started_at).toLocaleString()}</td></tr>)}
    </tbody></table></div>{!attempts?.length?<p className="muted">No attempts yet.</p>:null}</section>
  </>;
}