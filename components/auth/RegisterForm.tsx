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
  async function googleRegister() {
    setBusy(true); setMsg("");
    try {
      const supabase = createClient();
      const callback = new URL("/auth/confirm", window.location.origin);
      callback.searchParams.set("next", "/dashboard");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.toString(), queryParams: { prompt: "select_account" } },
      });
      if (error) setMsg(error.message);
    } catch {
      setMsg("Could not start Google sign-up. Please try again.");
    } finally {
      setBusy(false);
    }
  }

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
      <button className="seal seal-ghost" type="button" onClick={googleRegister} disabled={busy} style={{width:"100%",marginBottom:16}}>
        <span className="seal-fill" /><span className="seal-label google-action-label"><GoogleIcon />{busy ? "Please wait…" : "Continue with Google"}</span>
      </button>
      <p className="muted" style={{textAlign:"center",marginBottom:14}}>or create an account with email</p>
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

function GoogleIcon() {
  return <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.22c1.89-1.74 2.98-4.3 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.61-2.41l-3.22-2.51c-.9.6-2.05.96-3.39.96-2.61 0-4.83-1.76-5.63-4.13H3.04v2.59A9.99 9.99 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.37 13.91A6.01 6.01 0 0 1 6.05 12c0-.66.11-1.3.32-1.91V7.5H3.04A10 10 0 0 0 2 12c0 1.61.38 3.13 1.04 4.5l3.33-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.83 1.49l2.87-2.87C16.95 2.91 14.7 2 12 2a9.99 9.99 0 0 0-8.96 5.5l3.33 2.59C7.17 7.72 9.39 5.96 12 5.96Z"/></svg>;
}
