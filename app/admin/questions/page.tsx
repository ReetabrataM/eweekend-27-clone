import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { events } from "@/lib/events";
import { createQuestion, updateQuestion, deleteQuestion, bulkImportQuestions } from "../actions";



const letters = ["A","B","C","D"];
function fields(q?: any) {
  return <>
    <label className="field">Event<select name="event_slug" defaultValue={q?.event_slug||events[0].slug}>{events.map(e=><option key={e.slug} value={e.slug}>{e.name}</option>)}</select></label>
    <label className="field">Question<textarea name="prompt" required defaultValue={q?.prompt||""} /></label>
    {[0,1,2,3].map(i=><label key={i} className="field">Option {letters[i]}<input name={`opt${i}`} required defaultValue={q?.options?.[i]||""} /></label>)}
    <div className="grid2">
      <label className="field">Correct answer<select name="correct_index" defaultValue={q?.correct_index??0}>{letters.map((l,i)=><option key={l} value={i}>{l}</option>)}</select></label>
      <label className="field">Marks<input name="marks" type="number" min={1} defaultValue={q?.marks||1} /></label>
    </div>
    <div className="grid2">
      <label className="field">Order<input name="sort_order" type="number" defaultValue={q?.sort_order||0} /></label>
      <label className="field">Live?<span><input type="checkbox" name="is_active" defaultChecked={q ? q.is_active : true} style={{width:"auto"}} /> Published to students</span></label>
    </div>
  </>;
}


export const instant = false;
export default async function Page({ searchParams }: { searchParams: Promise<{ event?: string; edit?: string }> }) {
  await connection();
  const { event, edit } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("questions").select("*").order("event_slug").order("sort_order");
  if (event) query = query.eq("event_slug", event);
  const { data: questions } = await query.limit(500);
  const editing = edit ? (questions||[]).find((q:any)=>q.id===edit) : null;
  return <>
    <section className="panel"><h2>{editing ? "Edit question" : "Add a question"}</h2>
      <form action={editing ? updateQuestion.bind(null, editing.id) : createQuestion} className="auth-form">
        {fields(editing)}
        <div className="btn-row"><button className="seal" type="submit"><span className="seal-fill"/><span className="seal-label">{editing?"Save changes":"Add question"}</span></button>
        {editing?<a className="text-button" href="/admin/questions">Cancel edit</a>:null}</div>
      </form>
    </section>

    <section className="panel"><h2>Bulk import (30 at a time)</h2>
      <p className="muted">Separate questions with a blank line. Students never see the answer key.</p>
      <pre style={{whiteSpace:"pre-wrap",background:"#1a0d2e",padding:12}}>{`Q: What does ROI stand for?\nA) Return on Investment\nB) Rate of Interest\nC) Revenue of Income\nD) Return on Inventory\nAnswer: A`}</pre>
      <form action={async (fd: FormData)=>{ "use server"; await bulkImportQuestions(String(fd.get("event_slug")), String(fd.get("text")||"")); }} className="auth-form">
        <label className="field">Event<select name="event_slug">{events.map(e=><option key={e.slug} value={e.slug}>{e.name}</option>)}</select></label>
        <label className="field">Paste questions<textarea name="text" placeholder="Q: ... " /></label>
        <button className="seal seal-ghost" type="submit"><span className="seal-fill"/><span className="seal-label">Import all</span></button>
      </form>
    </section>

    <section className="panel"><h2>Question bank ({questions?.length||0})</h2>
      <form method="get" className="btn-row"><select name="event" defaultValue={event||""} style={{maxWidth:280}}><option value="">All events</option>{events.map(e=><option key={e.slug} value={e.slug}>{e.name}</option>)}</select><button className="seal seal-small"><span className="seal-fill"/><span className="seal-label">Filter</span></button></form>
      <div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Event</th><th>Question</th><th>Answer</th><th>Marks</th><th>Live</th><th></th></tr></thead><tbody>
      {(questions||[]).map((q:any)=>(
        <tr key={q.id}><td>{events.find(e=>e.slug===q.event_slug)?.name||q.event_slug}</td><td>{q.prompt}<br/><span className="muted">{(q.options||[]).map((o:string,i:number)=>`${letters[i]}. ${o}`).join(" · ")}</span></td>
        <td><span className="chip on">{letters[q.correct_index]}</span></td><td>{q.marks}</td><td>{q.is_active?"Yes":"No"}</td>
        <td><div className="btn-row"><a className="text-button" href={`/admin/questions?edit=${q.id}`}>Edit</a>
        <form action={deleteQuestion.bind(null,q.id)}><button className="text-button" type="submit">Delete</button></form></div></td></tr>
      ))}
      </tbody></table></div>
    </section>
  </>;
}