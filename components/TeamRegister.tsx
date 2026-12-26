"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_TEAM = 4; // leader + up to 3 teammates, enforced in UI and in the database

export default function TeamRegister({ slug, userId }: { slug: string; userId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const fd = new FormData(e.currentTarget);
    const teamName = String(fd.get("teamName") || "").trim();
    const memberEmails = [1,2,3].map(i=>String(fd.get(`member${i}`) || "").trim()).filter(Boolean);
    if (!teamName) { setMsg("Give your team a name."); setBusy(false); return; }
    if (memberEmails.length > MAX_TEAM - 1) {
      setMsg(`A team has ${MAX_TEAM} spots total — you plus ${MAX_TEAM-1} teammates. You entered ${memberEmails.length} teammate emails.`);
      setBusy(false); return;
    }
    const supabase = createClient();
    const { data: team, error } = await supabase.from("teams").insert({ event_slug: slug, name: teamName, leader_id: userId }).select().single();
    if (error || !team) { setMsg(error?.message || "Could not create team."); setBusy(false); return; }
    await supabase.from("team_members").insert({ team_id: team.id, user_id: userId, role: "leader" });
    let note = "";
    if (memberEmails.length) {
      const { data: profs } = await supabase.from("profiles").select("id,email").in("email", memberEmails);
      const rows = (profs||[]).filter(p=>p.id!==userId).slice(0, MAX_TEAM-1).map(p=>({ team_id: team.id, user_id: p.id, role: "member" }));
      if (rows.length) await supabase.from("team_members").insert(rows);
      const missing = memberEmails.filter(em => !(profs||[]).some(p=>p.email===em));
      if (missing.length) note = ` Note: ${missing.join(", ")} not found yet — ask them to register first, then add them, or share your join code below.`;
    }
    setMsg(`Team registered! Your join code is ${(team as any).join_code}. Share it so others can join.${note}`);
    setBusy(false);
    setTimeout(()=>{ router.push("/dashboard"); router.refresh(); }, 2500);
  }
  return (
    <section className="panel"><h2>Register your team — or join one</h2>
      <p className="muted">Creating a team makes <strong>you the team leader</strong>. A team has {MAX_TEAM} spots total: you + up to {MAX_TEAM-1} teammates. Teammates must already have an E-Weekend account (same email) to be added now — or share your join code after creating the team.</p>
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
      <p className="muted">Don’t want to create a team? <a href="#join" style={{color:"var(--blush)",fontWeight:700}}>Join an existing team with a code ↓</a></p>
    </section>
  );
}