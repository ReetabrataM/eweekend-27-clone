import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getMyDashboard } from "@/lib/data";
import { isAdminRole } from "@/lib/auth";
import { events, registrationStatus, missingMembers, eventMeta } from "@/lib/events";
import AddMember from "@/components/AddMember";
import JoinTeam, { CopyCodeButton } from "@/components/JoinTeam";
import TeamInvites from "@/components/TeamInvites";
import { DeleteTeamButton, LeaveTeamButton } from "@/components/TeamActions";
import { TeamDialogButton } from "@/components/TeamDialog";

export const metadata = { title: "Dashboard" };
export const instant = false;

async function signOut() { "use server"; const s = await createClient(); await s.auth.signOut(); redirect("/login"); }

export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");
  const { profile, ledTeams, memberOf, attempts, members, memberCounts, pendingInvites, rosters } = await getMyDashboard(user.id);
  const name = profile?.full_name || user.user_metadata?.full_name || user.email;
  const role = profile?.role || "student";
  const teamByEvent = new Map<string, any>();
  ledTeams.forEach((t:any)=>teamByEvent.set(t.event_slug,{team:t,leader:true}));
  (memberOf||[]).filter((m:any)=>m.status==="accepted").forEach((m:any)=>{ if(m.teams && !teamByEvent.has(m.teams.event_slug)) teamByEvent.set(m.teams.event_slug,{team:m.teams,leader:false}); });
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

      <TeamInvites invites={pendingInvites||[]} />
      <section className="panel"><h2>Your competitions</h2>
        <div className="table-wrap" style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Competition</th><th>Status</th><th>Team</th><th>Prelim</th><th></th></tr></thead>
        <tbody>{events.map(ev=>{
          const reg = teamByEvent.get(ev.slug); const att = attemptByEvent.get(ev.slug);
          const mates = reg ? (members||[]).filter((m:any)=>m.team_id===reg.team.id) : [];
          const roster = reg ? (rosters?.[reg.team.id] || []) : [];
          const rosterAccepted = roster.filter((m:any)=>m.status==="accepted");
          const rosterPending = roster.filter((m:any)=>m.status==="pending");
          return <tr key={ev.slug}>
            <td><Link href={`/events/${ev.slug}`}>{ev.name}</Link><br/><span className="muted">{ev.tagline}</span></td>
            <td>{(()=>{ const st = reg ? registrationStatus(ev.slug, memberCounts?.[reg.team.id] ?? (reg.leader?1:0) + (members||[]).filter((m:any)=>m.team_id===reg.team.id).length) : "not_registered";
            if (st==="complete") return <><span className="chip on">Registered</span>{reg?.leader?<><br/><span className="chip leader" style={{marginTop:6}}>Team leader</span></>:null}</>;
            if (st==="incomplete") return <><span className="chip" style={{borderColor:"var(--rose)",color:"var(--blush)"}}>Registration incomplete</span><br/><span className="muted">Needs {missingMembers(ev.slug, memberCounts?.[reg.team.id] ?? 1)} more · {eventMeta[ev.slug]?.teamSize}</span>{reg?.leader?<><br/><span className="chip leader" style={{marginTop:6}}>Team leader</span></>:null}</>;
            return <span className="chip">Not registered</span>; })()}</td>
            <td>{reg ? <>{reg.team.name} <span className="muted">({rosterAccepted.length}/{eventMeta[ev.slug]?.maxMembers})</span><br/><span className="muted">{rosterAccepted.map((m:any,i:number)=><span key={i}>{m.full_name}{m.role==="leader"?" (leader)":""}{i<rosterAccepted.length-1?", ":""}</span>)}{rosterPending.length ? <><br/><span style={{color:"var(--blush)"}}>Waiting for {rosterPending.map((m:any)=>m.full_name).join(", ")} to accept</span></> : null}</span></> : "-"}</td>
            <td>{att?.status==="submitted" ? `Submitted · ${att.score}/${att.total}` : att ? "In progress" : reg ? (registrationStatus(ev.slug, memberCounts?.[reg.team.id] ?? 1)==="complete" ? "Not started" : "Add teammates first") : "-"}</td>
            <td>{reg ? (att?.status==="submitted" ? <Link href={`/events/${ev.slug}`}>View</Link> : registrationStatus(ev.slug, memberCounts?.[reg.team.id] ?? 1)==="complete" ? <Link href={`/quiz/${ev.slug}`}>{att?"Continue":"Start prelim"}</Link> : <Link href={`/events/${ev.slug}`}>Complete team</Link>) : <Link href={`/events/${ev.slug}`}>Register team</Link>}</td>
          </tr>;
        })}</tbody></table></div>
      </section>

      {ledTeams.length ? <section className="panel"><h2>Your team codes</h2><p className="muted">Invite your teammates with this code.</p>{ledTeams.map((t:any)=><div key={t.id} className="btn-row"><TeamDialogButton teamName={t.name} eventSlug={t.event_slug} roster={rosters?.[t.id]||[]} maxMembers={eventMeta[t.event_slug]?.maxMembers} userId={user.id} leaderId={t.leader_id} /><CopyCodeButton code={t.join_code||""} /><DeleteTeamButton teamId={t.id} teamName={t.name} /></div>)}</section> : null}
      <JoinTeam />
      {(memberOf||[]).filter((m:any)=>m.status==="accepted" && m.teams && m.role!=="leader" && m.teams.leader_id!==user.id).length ? <section className="panel"><h2>Your teams</h2><p className="muted">Use Leave team if you want to join a different team in the same competition.</p>{(memberOf||[]).filter((m:any)=>m.status==="accepted" && m.teams && m.role!=="leader" && m.teams.leader_id!==user.id).map((m:any)=><div key={m.team_id} className="btn-row"><TeamDialogButton teamName={m.teams.name} eventSlug={m.teams.event_slug} roster={rosters?.[m.team_id]||[]} maxMembers={eventMeta[m.teams.event_slug]?.maxMembers} userId={user.id} leaderId={m.teams.leader_id} /><LeaveTeamButton teamId={m.team_id} teamName={m.teams.name} /></div>)}</section> : null}
      {ledTeams.length ? <section className="panel"><h2>Add teammates</h2><p className="muted">Add teammates by email.</p>
        {ledTeams.map((t:any)=><div key={t.id}><TeamDialogButton teamName={t.name} eventSlug={t.event_slug} roster={rosters?.[t.id]||[]} maxMembers={eventMeta[t.event_slug]?.maxMembers} userId={user.id} leaderId={t.leader_id} /><AddMember teamId={t.id} /></div>)}
      </section> : null}

      <section className="panel"><h2>Find an event</h2><div className="btn-row">{events.map(ev=><Link key={ev.slug} className="seal seal-ghost" href={`/events/${ev.slug}`}><span className="seal-fill"/><span className="seal-label">{ev.name}</span></Link>)}</div></section>
    </div></main>
  );
}