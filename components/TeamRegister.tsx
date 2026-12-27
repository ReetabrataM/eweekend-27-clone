"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AddMember from "@/components/AddMember";

export default function TeamRegister({ slug, userId }: { slug: string; userId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdTeam, setCreatedTeam] = useState<any>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const fd = new FormData(e.currentTarget);
    const teamName = String(fd.get("teamName") || "").trim();
    if (!teamName) { setMsg("Give your team a name."); setBusy(false); return; }
    const supabase = createClient();
    const { data: team, error } = await supabase.from("teams").insert({ event_slug: slug, name: teamName, leader_id: userId }).select().single();
    if (error || !team) { setMsg(error?.message || "Could not create team."); setBusy(false); return; }
    await supabase.from("team_members").insert({ team_id: team.id, user_id: userId, role: "leader" });
    setCreatedTeam(team);
    setMsg(`Team created. Search and invite registered teammates right here, or share this code: ${(team as any).join_code}.`);
    setBusy(false);
    router.refresh();
  }
  return (
    <section className="panel"><h2>Register your team or join one</h2>
      <p className="muted">Start with a name. You can find registered teammates by name from your dashboard.</p>
      {!createdTeam ? <form className="auth-form" onSubmit={onSubmit}>
        <label className="field">Team name<input name="teamName" required placeholder="e.g. The Night Owls" /></label>
        {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
        <button className="seal" type="submit" disabled={busy}><span className="seal-fill"/><span className="seal-label">{busy?"Registering…":"Create team as leader"}</span></button>
      </form> : <div className="team-created-panel">
        <p className="auth-msg">{msg}</p>
        <p className="team-code-display">Join code <strong>{createdTeam.join_code}</strong></p>
        <AddMember teamId={createdTeam.id} eventSlug={slug} maxMembers={slug === "data-binge" ? 3 : 4} />
      </div>}
      <p className="muted">Do not want to create a team? <a href="#join" style={{color:"var(--blush)",fontWeight:700}}>Join an existing team with a code ↓</a></p>
    </section>
  );
}
