import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getMyDashboard } from "@/lib/data";
import { isAdminRole } from "@/lib/auth";
import { events, registrationStatus, eventMeta } from "@/lib/events";
import AddMember from "@/components/AddMember";
import JoinTeam, { CopyCodeButton } from "@/components/JoinTeam";
import TeamInvites from "@/components/TeamInvites";
import { DeleteTeamButton, LeaveTeamButton } from "@/components/TeamActions";
import { TeamDialogButton } from "@/components/TeamDialog";
import ProfileCompletion from "@/components/ProfileCompletion";
import DashboardMotion from "@/components/DashboardMotion";
import EventFinder from "@/components/EventFinder";

export const metadata = { title: "Dashboard" };
export const instant = false;

async function signOut() { "use server"; const s = await createClient(); await s.auth.signOut(); redirect("/login"); }

export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");
  const { profile, ledTeams, memberOf, attempts, memberCounts, pendingInvites, rosters } = await getMyDashboard(user.id);
  const { data: examConfigs } = await supabase.from("exam_configs").select("event_slug,is_published");
  const configByEvent = new Map((examConfigs || []).map((config: any) => [config.event_slug, config]));
  const name = profile?.full_name || user.user_metadata?.full_name || user.email;
  const role = profile?.role || "student";
  const teamByEvent = new Map<string, any>();
  ledTeams.forEach((t:any)=>teamByEvent.set(t.event_slug,{team:t,leader:true}));
  (memberOf||[]).filter((m:any)=>m.status==="accepted").forEach((m:any)=>{ if(m.teams && !teamByEvent.has(m.teams.event_slug)) teamByEvent.set(m.teams.event_slug,{team:m.teams,leader:false}); });
  const attemptByEvent = new Map((attempts||[]).map((a:any)=>[a.event_slug,a]));
  const profileComplete = Boolean(profile?.full_name && profile?.phone && (profile as any)?.department);
  return (
    <DashboardMotion><main className="page-shell"><div className="page-inner">
      <section className="dashboard-hero dashboard-reveal">
        <span className="dashboard-hero-orb" /><p className="eyebrow">E-WEEKEND / PARTICIPANT PORTAL</p>
        <p className="chip">{role === "student" ? "Student" : role}</p>
        <h1>Welcome, {name}</h1>
        <p className="dashboard-hero-copy">Your arena is ready. Complete your profile, build your crew and choose the challenge that fits your edge.</p>
        <div className="dashboard-kpis"><span><b>{ledTeams.length}</b><small>Teams led</small></span><span><b>{memberOf?.filter((m:any)=>m.status === "accepted").length || 0}</b><small>Teams joined</small></span><span><b>{profileComplete ? "100%" : "—"}</b><small>Profile</small></span></div>
        <div className="btn-row">
          {isAdminRole(role) ? <Link className="seal" href="/admin"><span className="seal-fill"/><span className="seal-label">Admin dashboard</span></Link> : null}
          <form action={signOut}><button className="seal seal-ghost" type="submit"><span className="seal-fill"/><span className="seal-label">Log out</span></button></form>
        </div>
      </section>

      <ProfileCompletion profile={profile} email={user.email || ""} />

      <TeamInvites invites={pendingInvites||[]} />
      <section className="mission-board dashboard-reveal"><div className="section-heading"><div><p className="eyebrow">YOUR CURRENT RUN</p><h2>Mission board</h2></div><span className="section-mark">04 ARENAS</span></div>
        <div className="competition-grid">{events.map((ev, index)=>{
          const reg = teamByEvent.get(ev.slug); const att = attemptByEvent.get(ev.slug);
          const roster = reg ? (rosters?.[reg.team.id] || []) : [];
          const rosterAccepted = roster.filter((m:any)=>m.status==="accepted");
          const rosterPending = roster.filter((m:any)=>m.status==="pending");
          const memberCount = memberCounts?.[reg?.team.id] ?? (reg?.leader ? 1 : 0);
          const complete = reg && registrationStatus(ev.slug, memberCount) === "complete";
          return <article className={`competition-card competition-card-${index + 1}`} key={ev.slug}>
            <div className="competition-card-top"><span>0{index + 1}</span><span>{eventMeta[ev.slug]?.teamSize}</span></div>
            <p className="eyebrow">{ev.tagline}</p><h3>{ev.name}</h3><p className="competition-description">{ev.description}</p>
            <div className="competition-rule" />
            <div className="competition-status">{att?.status === "submitted" ? <><span className="status-dot done" />Submitted · {att.score}/{att.total}</> : att ? <><span className="status-dot live" />Prelim in progress</> : reg ? <><span className="status-dot" />{reg.team.name} · {rosterAccepted.length}/{eventMeta[ev.slug]?.maxMembers}</> : <><span className="status-dot muted-dot" />Unregistered arena</>}</div>
            {rosterPending.length ? <small className="competition-pending">Waiting on {rosterPending.length} teammate{rosterPending.length > 1 ? "s" : ""}</small> : null}
            <div className="competition-footer">{att?.status === "submitted" ? <span className="prelim-state submitted">Score locked</span> : att ? <Link className="card-cta" href={`/quiz/${ev.slug}`}>Continue run <b>↗</b></Link> : reg && configByEvent.get(ev.slug)?.is_published && complete ? <Link className="card-cta" href={`/quiz/${ev.slug}`}>Enter prelim <b>↗</b></Link> : <Link className="card-cta" href={`/events/${ev.slug}`}>{reg ? "Complete crew" : "View arena"} <b>↗</b></Link>}</div>
          </article>;
        })}</div>
      </section>

      {ledTeams.length ? <section className="panel dashboard-reveal"><p className="eyebrow">YOUR CREWS</p><h2>Your team codes</h2><p className="muted">Invite your teammates with a code or search their name below.</p>{ledTeams.map((t:any)=><div key={t.id} className="btn-row"><TeamDialogButton teamName={t.name} eventSlug={t.event_slug} roster={rosters?.[t.id]||[]} maxMembers={eventMeta[t.event_slug]?.maxMembers} userId={user.id} leaderId={t.leader_id} /><CopyCodeButton code={t.join_code||""} /><DeleteTeamButton teamId={t.id} teamName={t.name} /></div>)}</section> : null}
      <JoinTeam />
      {(memberOf||[]).filter((m:any)=>m.status==="accepted" && m.teams && m.role!=="leader" && m.teams.leader_id!==user.id).length ? <section className="panel"><h2>Your teams</h2><p className="muted">Use Leave team if you want to join a different team in the same competition.</p>{(memberOf||[]).filter((m:any)=>m.status==="accepted" && m.teams && m.role!=="leader" && m.teams.leader_id!==user.id).map((m:any)=><div key={m.team_id} className="btn-row"><TeamDialogButton teamName={m.teams.name} eventSlug={m.teams.event_slug} roster={rosters?.[m.team_id]||[]} maxMembers={eventMeta[m.teams.event_slug]?.maxMembers} userId={user.id} leaderId={m.teams.leader_id} /><LeaveTeamButton teamId={m.team_id} teamName={m.teams.name} /></div>)}</section> : null}
      {ledTeams.length ? <section className="panel dashboard-reveal"><p className="eyebrow">BUILD YOUR CREW</p><h2>Find teammates by name</h2><p className="muted">Registered users appear with their profile details so you can invite the right people.</p>
        {ledTeams.map((t:any)=><div key={t.id} className="team-search-block"><TeamDialogButton teamName={t.name} eventSlug={t.event_slug} roster={rosters?.[t.id]||[]} maxMembers={eventMeta[t.event_slug]?.maxMembers} userId={user.id} leaderId={t.leader_id} /><AddMember teamId={t.id} eventSlug={t.event_slug} maxMembers={eventMeta[t.event_slug]?.maxMembers} /></div>)}
      </section> : null}

      <EventFinder events={events} />
    </div></main></DashboardMotion>
  );
}
