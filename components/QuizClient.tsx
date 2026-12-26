"use client";
import { useState, useTransition } from "react";
import { submitQuiz, saveProgress } from "@/app/quiz/actions";
type Q = { id: string; prompt: string; options: string[]; marks: number };
export default function QuizClient({ slug, questions, initial }: { slug: string; questions: Q[]; initial: Record<string, number> }) {
  const [answers, setAnswers] = useState<Record<string, number>>(initial || {});
  const [idx, setIdx] = useState(0);
  const [pending, start] = useTransition();
  const q = questions[idx];
  const answered = Object.keys(answers).length;
  function pick(i: number) {
    const next = { ...answers, [q.id]: i };
    setAnswers(next);
    start(() => { void saveProgress(slug, next); });
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (answered < questions.length && !confirm(`You have answered ${answered} of ${questions.length}. Submit anyway?`)) return;
    start(() => { void submitQuiz(slug, answers); });
  }
  const opts = Array.isArray(q.options) ? q.options : [];
  return (
    <form onSubmit={submit}>
      <section className="qcard">
        <div className="btn-row" style={{justifyContent:"space-between"}}>
          <span className="chip">Question {idx+1} / {questions.length}</span>
          <span className="chip">{answered} answered · {q.marks} mark{q.marks===1?"":"s"}</span>
        </div>
        <h2 style={{fontSize:"1.4rem"}}>{q.prompt}</h2>
        <div style={{display:"grid",gap:10}}>
          {opts.map((op,i)=>(
            <label key={i} className={`qopt${answers[q.id]===i?" sel":""}`}>
              <input type="radio" name={q.id} checked={answers[q.id]===i} onChange={()=>pick(i)} />
              <span>{op}</span>
            </label>
          ))}
        </div>
        <div className="btn-row" style={{justifyContent:"space-between"}}>
          <button type="button" className="seal seal-ghost seal-small" disabled={idx===0} onClick={()=>setIdx(idx-1)}><span className="seal-fill"/><span className="seal-label">Previous</span></button>
          {idx < questions.length-1
            ? <button type="button" className="seal seal-small" onClick={()=>setIdx(idx+1)}><span className="seal-fill"/><span className="seal-label">Next</span></button>
            : <button type="submit" className="seal" disabled={pending}><span className="seal-fill"/><span className="seal-label">{pending?"Submitting…":"Submit prelim"}</span></button>}
        </div>
        <div className="dashes" style={{flexWrap:"wrap"}}>{questions.map((qq,i)=>(
          <button type="button" key={qq.id} aria-label={`Question ${i+1}`} aria-current={i===idx} onClick={()=>setIdx(i)} style={{background:answers[qq.id]!==undefined?"var(--cream)":undefined}} />
        ))}</div>
        <p className="muted">Progress saves automatically on this device/server as you answer.</p>
      </section>
    </form>
  );
}