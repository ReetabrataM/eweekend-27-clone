"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export default function TeamInvites({ invites }: { invites: any[] }) {
  const router = useRouter(); const [busyId,setBusyId]=useState(""); const [msg,setMsg]=useState("");
  async function respond(teamId: string, act: "accepted"|"declined") {
    setBusyId(teamId+act); setMsg("");
    const supabase = createClient();
    const { error } = await supabase.rpc("respond_to_invite", { tid: teamId, act });
    setBusyId(""); if (error) { setMsg(error.message); return; } router.refresh();
  }
  if (!invites?.length) return null;
  return (<section className="panel"><h2>Team invitations</h2>
    <p className="muted">You will count as a team member only after you accept.</p>
    {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
    {invites.map((inv:any)=>(<div key={inv.team_id} className="btn-row"><span><strong>{inv.teams?.name}</strong> <span className="muted">({inv.teams?.event_slug})</span></span>
      <button className="seal seal-small" disabled={busyId===inv.team_id+"accepted"} onClick={()=>respond(inv.team_id,"accepted")}><span className="seal-fill"/><span className="seal-label">{busyId===inv.team_id+"accepted" ? "Joining..." : "Accept invitation"}</span></button>
      <button className="seal seal-ghost seal-small" disabled={busyId===inv.team_id+"declined"} onClick={()=>respond(inv.team_id,"declined")}><span className="seal-fill"/><span className="seal-label">{busyId===inv.team_id+"declined" ? "Declining..." : "Decline"}</span></button></div>))}
    </section>);
}
