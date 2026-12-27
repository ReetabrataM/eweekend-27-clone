import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { eventBySlug, registrationStatus, eventMeta } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import QuizClient from "@/components/QuizClient";

export const instant = false;

export default async function Page({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { slug } = await params;
  const { done } = await searchParams;
  const ev = eventBySlug(slug);
  if (!ev) notFound();
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/quiz/${slug}`);

  const [{ data: config }, { data: att }] = await Promise.all([
    supabase.from("exam_configs").select("duration_seconds,opens_at,closes_at,is_published").eq("event_slug", slug).maybeSingle(),
    supabase.from("quiz_attempts").select("id,answers,score,total,status,started_at,deadline_at,violation_count").eq("user_id", user.id).eq("event_slug", slug).maybeSingle(),
  ]);

  if (att?.status === "submitted") {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <p className="chip leader">Individual examination submitted</p>
      <h1>{ev.name} prelim submitted</h1>
      <p>Your score: <strong>{att.score} / {att.total}</strong></p>
      <p className="muted">Your attempt has been recorded. Results and finalists will be announced by the organising team.</p>
      <div className="btn-row"><Link className="seal" href="/dashboard"><span className="seal-fill"/><span className="seal-label">Back to dashboard</span></Link></div>
    </section></div></main>;
  }

  if (!att) {
    const { data: ledTeam } = await supabase.from("teams").select("id").eq("event_slug", slug).eq("leader_id", user.id).maybeSingle();
    let teamId = (ledTeam as any)?.id as string | undefined;
    if (!teamId) {
      const { data: mem } = await supabase.from("team_members").select("team_id,status").eq("user_id", user.id).eq("status", "accepted");
      const { data: trows } = mem?.length ? await supabase.from("teams").select("id,event_slug").in("id", mem.map((m:any)=>m.team_id)) : { data: [] };
      teamId = ((trows||[]) as any[]).find((t:any)=>t.event_slug===slug)?.id;
    }
    let acceptedCount = 0;
    if (teamId) {
      const { count } = await supabase.from("team_members").select("user_id", {count:"exact",head:true}).eq("team_id", teamId).eq("status", "accepted");
      acceptedCount = count || 0;
    }
    if (!teamId || registrationStatus(slug, acceptedCount) !== "complete") {
      return <main className="page-shell"><div className="page-inner"><section className="panel">
        <h1>{ev.name} prelim not open yet</h1>
        <p>Your team needs {eventMeta[slug]?.teamSize} ({eventMeta[slug]?.minMembers}–{eventMeta[slug]?.maxMembers} members) before you can start your individual prelim. Teammates are counted once they accept their invitation.</p>
        <div className="btn-row"><Link className="seal" href="/dashboard"><span className="seal-fill"/><span className="seal-label">Go to dashboard</span></Link><Link className="seal seal-ghost" href={`/events/${slug}`}><span className="seal-fill"/><span className="seal-label">Back to event</span></Link></div>
      </section></div></main>;
    }
  }

  if (!config?.is_published && !att) {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <h1>{ev.name} prelim not live yet</h1>
      <p>The organisers have not published this examination yet. Check back soon.</p>
      <div className="btn-row"><Link className="seal" href={`/events/${slug}`}><span className="seal-fill"/><span className="seal-label">Back to event</span></Link></div>
    </section></div></main>;
  }
  const now = Date.now();
  const opensAt = config?.opens_at ? new Date(config.opens_at).getTime() : null;
  const closesAt = config?.closes_at ? new Date(config.closes_at).getTime() : null;
  const outsideWindow = (!att && ((opensAt !== null && now < opensAt) || (closesAt !== null && now > closesAt)));
  if (outsideWindow) {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <h1>{ev.name} prelim is not open</h1>
      <p>{opensAt !== null && now < opensAt ? `The examination opens on ${new Date(opensAt).toLocaleString()}.` : "The examination window has closed."}</p>
      <div className="btn-row"><Link className="seal" href="/dashboard"><span className="seal-fill"/><span className="seal-label">Back to dashboard</span></Link></div>
    </section></div></main>;
  }

  return <main className="page-shell"><div className="page-inner">
    <p className="muted"><Link href={`/events/${slug}`}>← {ev.name}</Link> · Individual preliminary examination · {Math.round(((config?.duration_seconds as number) || 1800)/60)} minutes</p>
    <h1 style={{fontSize:"clamp(2rem,5vw,3.4rem)"}}>{ev.name} prelim</h1>
    {done === "1" ? <p className="chip leader">Your examination has been submitted successfully.</p> : null}
    <QuizClient
      slug={slug}
      eventName={ev.name}
      questions={[]}
      initial={(att?.answers as any) || {}}
      attempt={att ? {id:att.id,answers:(att.answers as any)||{},deadlineAt:att.deadline_at,status:att.status} : null}
    />
  </div></main>;
}
