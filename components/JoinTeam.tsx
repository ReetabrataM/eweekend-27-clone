"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function CopyCodeButton({ code }: { code: string }) {
  const [label, setLabel] = useState("Copy code");
  async function copy() {
    try { await navigator.clipboard.writeText(code); setLabel("Copied ✓"); }
    catch { setLabel(code); }
    setTimeout(()=>setLabel("Copy code"), 2000);
  }
  return <button type="button" className="seal seal-ghost seal-small" onClick={copy}><span className="seal-fill"/><span className="seal-label">{label}: {code}</span></button>;
}

export default function JoinTeam() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const code = String(new FormData(e.currentTarget).get("code") || "").trim().toUpperCase();
    const supabase = createClient();
    const { data, error } = await supabase.rpc("join_team_by_code", { code });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    const team = Array.isArray(data) ? data[0] : data;
    setMsg(`You joined ${team?.name}.`);
    setTimeout(()=>{ router.refresh(); }, 800);
  }
  return (
    <section className="panel" id="join"><h2>Join a team with a code</h2>
      <p className="muted">Enter the code your team leader gave you to join. If you are already in a team for this competition, delete or leave that team first.</p>
      <form className="auth-form" onSubmit={onSubmit} style={{gridTemplateColumns:"1fr auto",display:"grid",alignItems:"end"}}>
        <label className="field">Team join code<input name="code" required placeholder="e.g. A1B2C3D4" style={{textTransform:"uppercase"}} /></label>
        <button className="seal seal-small" disabled={busy}><span className="seal-fill"/><span className="seal-label">{busy?"Joining…":"Join team"}</span></button>
        {msg ? <p className="auth-msg" role="alert" style={{gridColumn:"1/-1"}}>{msg}</p> : null}
      </form>
    </section>
  );
}