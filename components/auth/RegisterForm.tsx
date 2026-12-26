"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

export default function RegisterForm() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const fd = new FormData(e.currentTarget);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: String(fd.get("email") || ""), password: String(fd.get("password") || ""),
      options: { data: { full_name: String(fd.get("name") || "") }, emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    if (data.session) { router.push("/dashboard"); router.refresh(); }
    else setMsg("Account created. Check your email to confirm, then log in.");
  }
  return (
    <main className="soon"><div className="soon-panel">
      <Logo className="soon-logo" /><h1>Register</h1>
      <form className="auth-form" onSubmit={onSubmit}>
        <label>Full name<input name="name" required autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={6} autoComplete="new-password" /></label>
        {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
        <button className="seal" type="submit" disabled={busy}><span className="seal-fill" /><span className="seal-label">{busy ? "Creating…" : "Create account"}</span></button>
      </form>
      <p className="auth-links"><span>Already registered?</span><Link href="/login">Log in</Link><Link href="/">Back to home</Link></p>
    </div></main>
  );
}