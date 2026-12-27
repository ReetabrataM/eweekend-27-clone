"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export function DeleteTeamButton({ teamId, teamName }: { teamId: string; teamName: string }) {
  const router = useRouter(); const [busy,setBusy]=useState(false); const [msg,setMsg]=useState("");
  async function onDelete() {
    if (!confirm(`Delete team "${teamName}"? This removes the team for all members and cannot be undone.`)) return;
    setBusy(true); setMsg("");
    const supabase = createClient();
    const { error } = await supabase.rpc("delete_my_team", { tid: teamId });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    router.refresh(); window.location.href = window.location.pathname === "/dashboard" ? "/dashboard" : window.location.pathname;
  }
  return (<span><button className="seal seal-ghost seal-small" disabled={busy} onClick={onDelete}><span className="seal-fill"/><span className="seal-label">{busy ? "Deleting..." : "Delete team"}</span></button>{msg ? <span className="auth-msg" role="alert"> {msg}</span> : null}</span>);
}
export function LeaveTeamButton({ teamId, teamName }: { teamId: string; teamName: string }) {
  const router = useRouter(); const [busy,setBusy]=useState(false); const [msg,setMsg]=useState("");
  async function onLeave() {
    if (!confirm(`Leave "${teamName}"? You will no longer be part of this team for this competition.`)) return;
    setBusy(true); setMsg("");
    const supabase = createClient();
    const { error } = await supabase.rpc("leave_team", { tid: teamId });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    router.refresh();
  }
  return (<span><button className="seal seal-ghost seal-small" disabled={busy} onClick={onLeave}><span className="seal-fill"/><span className="seal-label">{busy ? "Leaving..." : "Leave team"}</span></button>{msg ? <span className="auth-msg" role="alert"> {msg}</span> : null}</span>);
}
