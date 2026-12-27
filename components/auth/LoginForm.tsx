"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) { setMsg("Enter your email and password."); return; }
    setBusy(true); setMsg("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        setMsg(/invalid login/i.test(error.message)
          ? "Incorrect email or password. Check the spelling, or reset it using Forgot password below."
          : error.message);
        return;
      }
      const next = params.get("next") || "/dashboard";
      router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      router.refresh();
    } catch {
      setMsg("Could not reach the login server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function googleLogin() {
    setBusy(true); setMsg("");
    try {
      const supabase = createClient();
      const requestedNext = params.get("next") || "/dashboard";
      const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
      const callback = new URL("/auth/confirm", window.location.origin);
      callback.searchParams.set("next", next);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callback.toString(),
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) setMsg(error.message);
    } catch {
      setMsg("Could not start Google sign-in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) { setMsg("Type your email above first, then click “Forgot password?”."); return; }
    setBusy(true); setMsg("");
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: `${window.location.origin}/auth/reset` });
    setBusy(false);
    setMsg(error ? error.message : "Password reset email sent. Check your inbox and spam folder.");
  }

  return (
    <main className="soon"><div className="soon-panel">
      <Logo className="soon-logo" /><h1>Log in</h1>
      <button className="seal seal-ghost" type="button" onClick={googleLogin} disabled={busy} style={{width:"100%",marginBottom:16}}>
        <span className="seal-fill" /><span className="seal-label">{busy ? "Please wait…" : "Continue with Google"}</span>
      </button>
      <p className="muted" style={{textAlign:"center",marginBottom:14}}>or log in with email</p>
      <form className="auth-form" onSubmit={onSubmit} noValidate={false}>
        <label>Email<input name="email" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@college.edu" /></label>
        <label>Password
          <span style={{display:"flex",gap:8}}>
            <input name="password" type={show?"text":"password"} required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" />
            <button type="button" className="text-button" onClick={()=>setShow(s=>!s)} aria-label={show?"Hide password":"Show password"}>{show?"Hide":"Show"}</button>
          </span>
        </label>
        {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
        <button className="seal" type="submit" disabled={busy}><span className="seal-fill" /><span className="seal-label">{busy ? "Logging in…" : "Log in"}</span></button>
      </form>
      <p className="auth-links">
        <button type="button" className="text-button" onClick={forgot} disabled={busy}>Forgot password?</button>
        <span>No account yet?</span><Link href="/register">Register</Link><Link href="/">Back to home</Link>
      </p>
    </div></main>
  );
}