import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { events } from "@/lib/events";


export const metadata = { title: "Admin" };
export const instant = false;
export default async function Page() {
  await connection();
  const supabase = await createClient();
  const [users, teams, attempts, questions] = await Promise.all([
    supabase.from("profiles").select("*",{count:"exact",head:true}),
    supabase.from("teams").select("*",{count:"exact",head:true}),
    supabase.from("quiz_attempts").select("*",{count:"exact",head:true}),
    supabase.from("questions").select("*",{count:"exact",head:true}),
  ]);
  const stats: [string, number][] = [["Registered users", users.count||0],["Teams", teams.count||0],["Quiz attempts", attempts.count||0],["Questions", questions.count||0]];
  const perEvent: [string, number][] = [];
  for (const ev of events) {
    const { count } = await supabase.from("questions").select("*",{count:"exact",head:true}).eq("event_slug",ev.slug).eq("is_active",true);
    perEvent.push([ev.name, count||0]);
  }
  return <>
    <section className="event-grid">{stats.map(([k,v])=><div key={k} className="event-card"><p className="muted">{k}</p><h2 style={{fontSize:"2.4rem"}}>{v}</h2></div>)}</section>
    <section className="panel"><h2>Questions per event (target 30)</h2>
      {perEvent.map(([name,count])=><p key={name}>{name}: <strong>{count}</strong> live questions {count===30?<span className="chip on">Ready</span>:<span className="chip">Needs {Math.max(0,30-count)}</span>}</p>)}
      <p className="muted">Use Admin → Questions to add questions one by one or bulk-import.</p>
    </section>
  </>;
}