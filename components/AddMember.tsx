"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export default function AddMember({ teamId }: { teamId: string }) {
  const router = useRouter(); const [msg,setMsg]=useState(""); const [busy,setBusy]=useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const email = String(new FormData(e.currentTarget).get("email")||"").trim().toLowerCase();
    const supabase = createClient();
    const { count } = await supabase.from("team_members").select("*",{count:"exact",head:true}).eq("team_id", teamId).in("status",["accepted","pending"]);
    if ((count||0) >= 4) { setMsg("This team already has 4 people (including pending invites)."); setBusy(false); return; }
    const { data: rows, error: lookupError } = await supabase.rpc("find_user_by_email", { p_email: email });
    const data = Array.isArray(rows) ? rows[0] : rows;
    if (lookupError) { setMsg(lookupError.message); setBusy(false); return; }
    if (!data) { setMsg("No E-Weekend account with that email yet."); setBusy(false); return; }
    const { error } = await supabase.from("team_members").insert({ team_id: teamId, user_id: data.id, role: "member", status: "pending" });
    setMsg(error ? error.message : "Invite sent. They can accept it from their dashboard."); setBusy(false);
    if (!error) router.refresh();
  }
  return <form className="auth-form" onSubmit={onSubmit} style={{gridTemplateColumns:"1fr auto",display:"grid",alignItems:"end"}}>
    <label className="field">Teammate email<input name="email" type="email" required /></label>
    <button className="seal seal-small" disabled={busy}><span className="seal-fill"/><span className="seal-label">{busy?"…":"Add"}</span></button>
    {msg?<p className="auth-msg" role="alert" style={{gridColumn:"1/-1"}}>{msg}</p>:null}
  </form>;
}