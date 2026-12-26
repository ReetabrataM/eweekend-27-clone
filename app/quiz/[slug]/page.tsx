import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { eventBySlug } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import QuizClient from "@/components/QuizClient";

export const instant = false;
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ev = eventBySlug(slug);
  if (!ev) notFound();
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/quiz/${slug}`);
  // must be registered (leader or member) for a prelim attempt to be meaningful — allow attempt anyway but warn
  const { data: qs } = await supabase.from("student_questions" as any).select("*").eq("event_slug", slug).order("sort_order", { ascending: true });
  const questions = (qs || []) as any[];
  const { data: att } = await supabase.from("quiz_attempts").select("*").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
  if (att?.status === "submitted") {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <h1>{ev.name} — Prelim submitted</h1>
      <p>Your score: <strong>{att.score} / {att.total}</strong></p>
      <p className="muted">Results and finalists will be announced by the organising team.</p>
      <div className="btn-row"><Link className="seal" href="/dashboard"><span className="seal-fill"/><span className="seal-label">Back to dashboard</span></Link></div>
    </section></div></main>;
  }
  if (!questions.length) {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <h1>{ev.name} — Prelim not live yet</h1>
      <p>The prelim questions for this event have not been published by the organisers yet. Check back soon.</p>
      <div className="btn-row"><Link className="seal" href={`/events/${slug}`}><span className="seal-fill"/><span className="seal-label">Back to event</span></Link></div>
    </section></div></main>;
  }
  return <main className="page-shell"><div className="page-inner">
    <p className="muted"><Link href={`/events/${slug}`}>← {ev.name}</Link> · Preliminary round · {questions.length} questions</p>
    <h1 style={{fontSize:"clamp(2rem,5vw,3.4rem)"}}>{ev.name} prelim</h1>
    <QuizClient slug={slug} questions={questions.map(q=>({id:q.id,prompt:q.prompt,options:q.options,marks:q.marks}))} initial={(att?.answers as any) || {}} />
  </div></main>;
}