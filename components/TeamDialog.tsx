"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type RosterMember = { user_id: string; full_name: string; role: string; status: string };

export function TeamDialogButton({ teamName, eventSlug, roster, maxMembers, userId, leaderId }: { teamName: string; eventSlug: string; roster: RosterMember[]; maxMembers?: number; userId: string; leaderId?: string }) {
  const [open, setOpen] = useState(false);
  const accepted = roster.filter(m => m.status === "accepted");
  const pending = roster.filter(m => m.status === "pending");
  const leader = roster.find(m => m.role === "leader") || accepted[0];
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);
  const dialog = open ? createPortal(
    <div className="team-dialog-backdrop" role="dialog" aria-modal="true" aria-label={`Team ${teamName}`} onClick={() => setOpen(false)}>
      <div className="team-dialog" onClick={e => e.stopPropagation()}>
        <div className="team-dialog-head">
          <div><h3>{teamName}</h3><p className="muted">{eventSlug} · {accepted.length}{maxMembers ? `/${maxMembers}` : ""} members</p></div>
          <button type="button" className="text-button" onClick={() => setOpen(false)} aria-label="Close">Close</button>
        </div>
        <ul className="team-dialog-list">
          {leader ? <li className="team-dialog-row"><span>{leader.full_name || "Member"}</span><span className="chip leader">Team leader</span>{leader.user_id === userId ? <span className="muted">(you)</span> : null}</li> : null}
          {accepted.filter(m => !leader || m.user_id !== leader.user_id).map(m => (
            <li key={m.user_id} className="team-dialog-row"><span>{m.full_name || "Member"}</span><span className="chip">Member</span>{m.user_id === userId ? <span className="muted">(you)</span> : null}</li>
          ))}
          {pending.map(m => (
            <li key={m.user_id} className="team-dialog-row muted"><span>{m.full_name || "Teammate"}</span><span className="chip">Invited, waiting to accept</span></li>
          ))}
          {!roster.length ? <li className="muted">No members listed yet.</li> : null}
        </ul>
        {leaderId && leaderId !== userId ? <p className="muted">You are a member of this team.</p> : leaderId === userId ? <p className="muted">You lead this team.</p> : null}
      </div>
    </div>,
    document.body
  ) : null;
  return (
    <>
      <button type="button" className="team-open" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`View team ${teamName}`}>
        <strong>{teamName}</strong> <span className="muted">({eventSlug})</span>
        <span className="team-open-hint">{accepted.length}{maxMembers ? `/${maxMembers}` : ""} members, tap to view</span>
      </button>
      {dialog}
    </>
  );
}
