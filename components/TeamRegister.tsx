"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_BY_EVENT: Record<string, number> = { "data-binge": 3 }; // total incl. leader; enforced in UI and DB

export default function TeamRegister({ slug, userId }: { slug: string; userId: string }) {
  const MAX_TEAM = MAX_BY_EVENT[slug] ?? 4;
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const fd = new FormData(e.currentTarget);
    const teamName = String(fd.get("teamName") || "").trim();
    const memberEmails = [1,2,3].map(i=>String(fd.get(`member${i}`) || "").trim().toLowerCase()).filter(Boolean);
    if (!teamName) { setMsg("Give your team a name."); setBusy(false); return; }
    if (memberEmails.length > MAX_TEAM - 1) {
      setMsg(`A team can have ${MAX_TEAM} members including you. You entered ${memberEmails.length} teammate emails.`);
      setBusy(false); return;
    }
    const supabase = createClient();
    const { data: team, error } = await supabase.from("teams").insert({ event_slug: slug, name: teamName, leader_id: userId }).select().single();
    if (error || !team) { setMsg(error?.message || "Could not create team."); setBusy(false); return; }
    await supabase.from("team_members").insert({ team_id: team.id, user_id: userId, role: "leader" });
    let note = "";
    if (memberEmails.length) {
      const profs: any[] = []; for (const em of memberEmails) { const { data } = await supabase.rpc("find_user_by_email", { p_email: em }); if (Array.isArray(data)) profs.push(...data); }
      const rows = (profs||[]).filter(p=>p.id!==userId).slice(0, MAX_TEAM-1).map(p=>({ team_id: team.id, user_id: p.id, role: "member", status: "pending" }));
      if (rows.length) await supabase.from("team_members").insert(rows);
      const missing = memberEmails.filter(em => !(profs||[]).some(p=>p.email===em));
      if (missing.length) note = ` ${missing.join(", ")} was not added. Check the email and try again.`;
    }
    setMsg(`Team created for this event. Invite your teammates with this code: ${(team as any).join_code}.${note}`);
    setBusy(false);
    setTimeout(()=>{ router.push("/dashboard"); router.refresh(); }, 2500);
  }
  return (
    <section className="panel"><h2>Register your team or join one</h2>
      <p className="muted">Team name and teammates.</p>
      <form className="auth-form" onSubmit={onSubmit}>
        <label className="field">Team name<input name="teamName" required placeholder="e.g. The Night Owls" /></label>
        <span className="field">Teammates
          <input name="member1" type="email" placeholder="Teammate 1 email" />
          <input name="member2" type="email" placeholder="Teammate 2 email" />
          <input name="member3" type="email" placeholder="Teammate 3 email" />
        </span>
        {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
        <button className="seal" type="submit" disabled={busy}><span className="seal-fill"/><span className="seal-label">{busy?"Registering…":"Create team as leader"}</span></button>
      </form>
      <p className="muted">Do not want to create a team? <a href="#join" style={{color:"var(--blush)",fontWeight:700}}>Join an existing team with a code ↓</a></p>
    </section>
  );
}