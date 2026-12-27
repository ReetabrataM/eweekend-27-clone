import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { events, eventBySlug, eventMeta, schedule, registrationStatus, missingMembers } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import TeamRegister from "@/components/TeamRegister";
import JoinTeam, { CopyCodeButton } from "@/components/JoinTeam";
import { DeleteTeamButton, LeaveTeamButton } from "@/components/TeamActions";
import AddMember from "@/components/AddMember";

export async function generateStaticParams() { return events.map(e=>({slug:e.slug})); }

export const instant = false;
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ev = eventBySlug(slug);
  if (!ev) notFound();
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let myTeam: any = null; let members: any[] = []; let attempt: any = null; let qCount = 0;
  if (user) {
    const { data: led } = await supabase.from("teams").select("*").eq("event_slug", slug).eq("leader_id", user.id).maybeSingle();
    myTeam = led;
    if (!myTeam) {
      const { data: mem } = await supabase.from("team_members").select("team_id, status, teams(*)").eq("user_id", user.id);
      const t = (mem||[]).filter((m:any)=>m.status==="accepted").map((m:any)=>m.teams).find((t:any)=>t?.event_slug===slug);
      if (t) myTeam = t;
    }
    if (myTeam) {
      const { data: rrows } = await supabase.rpc("get_team_roster", { tid: myTeam.id });
      const data = rrows || [];
      members = data || [];
    }
    const { data: att } = await supabase.from("quiz_attempts").select("*").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    attempt = att;
  }
  const { count } = await supabase.from("student_questions" as any).select("*", { count:"exact", head:true }).eq("event_slug", slug);
  qCount = count || 0;
  const acceptedMembers = members.filter((m:any)=>!m.status||m.status==="accepted");
  const pendingMembers = members.filter((m:any)=>m.status==="pending");
  const meta = eventMeta[slug];
  const isLeader = user && myTeam?.leader_id === user.id;
  return (
    <main className="page-shell"><div className="page-inner">
      <Link href="/events" className="muted">← All events</Link>
      <section className="panel event-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="event-hero-art" src={ev.card} alt={ev.name} />
        <div className="event-hero-body">
          <h1 style={{fontSize:"clamp(2.2rem,6vw,4rem)"}}>{ev.name}</h1>
          <p>{ev.description}</p>
          <div className="btn-row">
            <span className="chip">{ev.tagline}</span><span className="chip">Team: {meta?.teamSize}</span><span className="chip">{meta?.prelim}</span>
            <span className="chip">{qCount} questions live</span>
          </div>
          <dl>{schedule.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="muted">How it works: register or log in below, create a team as leader (or join one with its code), then take the preliminary quiz from this page or your dashboard.</p>
        </div>
      </section>

      {!user ? (
        <section className="panel"><h2>Register as a team</h2>
          <p>You need an account first. Create an account, then come back here. You will lead your team.</p>
          <div className="btn-row">
            <Link className="seal" href={`/register?next=/events/${slug}`}><span className="seal-fill"/><span className="seal-label">Register</span></Link>
            <Link className="seal seal-ghost" href={`/login?next=/events/${slug}`}><span className="seal-fill"/><span className="seal-label">Log in</span></Link>
          </div>
        </section>
      ) : myTeam ? (
        <section className="panel"><h2>Your team: {myTeam.name}</h2>
          <p>{isLeader ? <span className="chip leader">You are the team leader</span> : <span className="chip">Team member</span>} <span className="chip">{acceptedMembers.length}/{meta?.maxMembers} members</span>{" "}
            {registrationStatus(slug, acceptedMembers.length) === "complete"
              ? <span className="chip on">Registration complete</span>
              : <span className="chip" style={{borderColor:"var(--rose)",color:"var(--blush)"}}>Registration incomplete. Add {missingMembers(slug, acceptedMembers.length)} more</span>}</p>
          {isLeader && myTeam.join_code ? <div className="btn-row"><span>Invite your teammates with this code:</span><CopyCodeButton code={myTeam.join_code} /></div> : null}
          {isLeader ? <div className="event-member-invite"><p className="eyebrow">BUILD YOUR CREW</p><h3>Invite a teammate by name</h3><p className="muted">Search registered participants and send the invitation without leaving this event.</p><AddMember teamId={myTeam.id} eventSlug={slug} maxMembers={meta?.maxMembers} /></div> : null}
          <ul>{acceptedMembers.map((m:any,i:number)=><li key={i}>{m.full_name || "Member"} ({m.role})</li>)}{pendingMembers.map((m:any,i:number)=><li key={"p"+i} className="muted">{m.full_name || "Teammate"} (invited, waiting to accept)</li>)}</ul>
          {attempt?.status === "submitted" ? (
            <p className="auth-msg">Prelim submitted. Score: {attempt.score} / {attempt.total}</p>
          ) : registrationStatus(slug, acceptedMembers.length) !== "complete" ? (
            <p className="auth-msg">Your registration is not complete yet. This competition needs {meta?.teamSize}. Add {missingMembers(slug, acceptedMembers.length)} more teammate{missingMembers(slug, acceptedMembers.length)===1?"":"s"} and share your join code below. The prelim will open after that.</p>
          ) : (
            <div className="btn-row"><Link className="seal" href={`/quiz/${slug}`}><span className="seal-fill"/><span className="seal-label">{attempt ? "Continue prelim" : "Start prelim quiz"}</span></Link></div>
          )}
          {isLeader ? <div className="btn-row"><DeleteTeamButton teamId={myTeam.id} teamName={myTeam.name} /></div> : <div className="btn-row"><LeaveTeamButton teamId={myTeam.id} teamName={myTeam.name} /></div>}
          <p className="muted">You can manage this team here or from your dashboard.</p>
        </section>
      ) : (
        <><TeamRegister slug={slug} userId={user.id} /><JoinTeam /></>
      )}
    </div></main>
  );
}
