import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getMyDashboard } from "@/lib/data";
import { isAdminRole } from "@/lib/auth";
import { events } from "@/lib/events";
import AddMember from "@/components/AddMember";
import JoinTeam, { CopyCodeButton } from "@/components/JoinTeam";

export const metadata = { title: "Dashboard" };
export const instant = false;

async function signOut() { "use server"; const s = await createClient(); await s.auth.signOut(); redirect("/login"); }

export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");
  const { profile, ledTeams, memberOf, attempts, members } = await getMyDashboard(user.id);
  const name = profile?.full_name || user.user_metadata?.full_name || user.email;
  const role = profile?.role || "student";
  const teamByEvent = new Map<string, any>();
  ledTeams.forEach((t:any)=>teamByEvent.set(t.event_slug,{team:t,leader:true}));
  (memberOf||[]).forEach((m:any)=>{ if(m.teams && !teamByEvent.has(m.teams.event_slug)) teamByEvent.set(m.teams.event_slug,{team:m.teams,leader:false}); });
  const attemptByEvent = new Map((attempts||[]).map((a:any)=>[a.event_slug,a]));
  return (
    <main className="page-shell"><div className="page-inner">
      <section className="panel">
        <p className="chip">{role === "student" ? "Student" : role}</p>
        <h1 style={{fontSize:"clamp(2rem,5vw,3.4rem)"}}>Welcome, {name}</h1>
        <p>{user.email}{profile?.college ? ` · ${profile.college}` : ""}</p>
        <div className="btn-row">
          {isAdminRole(role) ? <Link className="seal" href="/admin"><span className="seal-fill"/><span className="seal-label">Admin dashboard</span></Link> : null}
          <form action={signOut}><button className="seal seal-ghost" type="submit"><span className="seal-fill"/><span className="seal-label">Log out</span></button></form>
        </div>
      </section>

      <section className="panel"><h2>Your competitions</h2>
        <div className="table-wrap" style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Competition</th><th>Status</th><th>Team</th><th>Prelim</th><th></th></tr></thead>
        <tbody>{events.map(ev=>{
          const reg = teamByEvent.get(ev.slug); const att = attemptByEvent.get(ev.slug);
          const mates = reg ? (members||[]).filter((m:any)=>m.team_id===reg.team.id) : [];
          return <tr key={ev.slug}>
            <td><Link href={`/events/${ev.slug}`}>{ev.name}</Link><br/><span className="muted">{ev.tagline}</span></td>
            <td>{reg ? <span className="chip on">Registered</span> : <span className="chip">Not registered</span>}<br/>{reg?.leader ? <span className="chip leader" style={{marginTop:6}}>Team leader</span> : null}</td>
            <td>{reg ? <>{reg.team.name}<br/><span className="muted">{mates.map((m:any,i:number)=><span key={i}>{m.profiles?.full_name||m.profiles?.email}{i<mates.length-1?", ":""}</span>)}</span></> : "—"}</td>
            <td>{att?.status==="submitted" ? `Submitted · ${att.score}/${att.total}` : att ? "In progress" : reg ? "Not started" : "—"}</td>
            <td>{reg ? (att?.status==="submitted" ? <Link href={`/events/${ev.slug}`}>View</Link> : <Link href={`/quiz/${ev.slug}`}>{att?"Continue":"Start prelim"}</Link>) : <Link href={`/events/${ev.slug}`}>Register team</Link>}</td>
          </tr>;
        })}</tbody></table></div>
      </section>

      {ledTeams.length ? <section className="panel"><h2>Your team codes</h2><p className="muted">Share your code — anyone with it joins your team instantly (max 4 members).</p>{ledTeams.map((t:any)=><div key={t.id} className="btn-row"><span><strong>{t.name}</strong> ({t.event_slug})</span><CopyCodeButton code={t.join_code||""} /></div>)}</section> : null}
      <JoinTeam />
      {ledTeams.length ? <section className="panel"><h2>Add teammates</h2><p className="muted">As team leader, add members by the email they registered with.</p>
        {ledTeams.map((t:any)=><div key={t.id}><h3>{t.name} <span className="muted">({t.event_slug})</span></h3><AddMember teamId={t.id} /></div>)}
      </section> : null}

      <section className="panel"><h2>Find an event</h2><div className="btn-row">{events.map(ev=><Link key={ev.slug} className="seal seal-ghost" href={`/events/${ev.slug}`}><span className="seal-fill"/><span className="seal-label">{ev.name}</span></Link>)}</div></section>
    </div></main>
  );
}