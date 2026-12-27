"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { searchUsersForTeam, sendTeamInvite } from "@/app/dashboard/actions";

type Result = { id: string; email: string; full_name: string; phone?: string | null; department?: string | null; year?: string | null; registeredForEvent?: boolean };

export default function AddMember({ teamId, eventSlug, maxMembers = 4 }: { teamId: string; eventSlug: string; maxMembers?: number }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [selected, setSelected] = useState<Result | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setSelected(null);
    if (name.trim().length < 2) { setResults([]); setMsg("Enter at least two letters to search."); return; }
    setBusy(true);
    try {
      const data = await searchUsersForTeam(name.trim(), eventSlug);
      setResults(data as Result[]);
      if (!data.length) setMsg("No registered profile found for that name.");
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Member search failed. Please try again.");
    }
    setBusy(false);
  }

  async function invite(person: Result) {
    setBusy(true); setMsg("");
    try {
      const result = await sendTeamInvite(teamId, person.id, maxMembers);
      setMsg(result.message);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "The invitation could not be sent.");
    }
    setBusy(false);
    setSelected(null); router.refresh();
  }

  return <div className="member-search">
    <form className="member-search-form" onSubmit={search}>
      <label className="field">Find a registered teammate by name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Search by full name" /></label>
      <button className="seal seal-small" disabled={busy}><span className="seal-fill"/><span className="seal-label">{busy ? "…" : "Search"}</span></button>
    </form>
    {results.length ? <div className="member-search-results" aria-live="polite">{results.map((person) => <article className={`member-search-result${selected?.id === person.id ? " selected" : ""}`} key={person.id}>
      <div><strong>{person.full_name}</strong><span>{person.email}</span><small>{person.phone || "Phone not added"} · {person.department || "Department not added"} · {person.year || "UG1"}</small>{person.registeredForEvent ? <em className="member-event-warning">Already registered for this event</em> : null}</div>
      {person.registeredForEvent ? <span className="member-event-state">Already in event</span> : <button type="button" className="orbit-button" onClick={() => { setSelected(person); invite(person); }} disabled={busy}>Invite</button>}
    </article>)}</div> : null}
    {msg ? <p className="auth-msg member-search-msg" role="alert">{msg}{msg.startsWith("No registered") ? <><br /><Link href={`/register?next=/events/${eventSlug}`}>Send them to event registration ↗</Link></> : null}</p> : null}
  </div>;
}
