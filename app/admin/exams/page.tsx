import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { events } from "@/lib/events";
import { setExamLive, updateExamConfig } from "@/app/admin/actions";

export const metadata = { title: "Admin · Exam settings" };
export const instant = false;

function toLocal(value: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 16);
}

export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: configs } = await supabase.from("exam_configs").select("*").order("event_slug");
  const bySlug = new Map<string, any>((configs || []).map((c: any) => [c.event_slug, c] as [string, any]));
  return <>
    <section className="panel">
      <h2>Competition examination settings</h2>
      <p className="muted">Set the duration and availability window for each individual examination. Publishing controls whether students can start a new attempt; existing attempts can resume.</p>
    </section>
    {events.map(event => {
      const config: any = bySlug.get(event.slug);
      if (!config) return <section className="panel" key={event.slug}><h3>{event.name}</h3><p className="muted">Exam configuration row is missing. Reapply the secure individual exams migration.</p></section>;
      return <section className="panel" key={event.slug}>
        <div className="admin-exam-heading"><div><p className="eyebrow">PRELIM CONTROL</p><h2>{event.name}</h2></div><span className={`exam-live-badge ${config.is_published ? "live" : "locked"}`}>{config.is_published ? "● LIVE" : "◌ LOCKED"}</span></div>
        <div className="exam-live-actions"><form action={setExamLive.bind(null, event.slug, true)}><button className="exam-live-button" type="submit" disabled={config.is_published}>Make exam live <span>↗</span></button></form><form action={setExamLive.bind(null, event.slug, false)}><button className="exam-unlive-button" type="submit" disabled={!config.is_published}>Lock prelim <span>×</span></button></form></div>
        <form action={updateExamConfig.bind(null, event.slug)} className="auth-form">
          <label>Duration (minutes)<input name="duration_minutes" type="number" min="1" max="240" required defaultValue={Math.round(config.duration_seconds / 60)} /></label>
          <label>Opens at (UTC, optional)<input name="opens_at" type="datetime-local" defaultValue={toLocal(config.opens_at)} /></label>
          <label>Closes at (UTC, optional)<input name="closes_at" type="datetime-local" defaultValue={toLocal(config.closes_at)} /></label>
          <label style={{display:"flex",alignItems:"center",gap:10}}><input name="is_published" type="checkbox" defaultChecked={config.is_published} style={{width:18,height:18}} /> Publish examination for new attempts</label>
          <button className="seal" type="submit"><span className="seal-fill"/><span className="seal-label">Save {event.name} settings</span></button>
        </form>
      </section>;
    })}
  </>;
}
