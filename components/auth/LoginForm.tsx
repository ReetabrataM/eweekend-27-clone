"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const fd = new FormData(e.currentTarget);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: String(fd.get("email") || ""), password: String(fd.get("password") || ""),
    });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    const next = params.get("next") || "/dashboard";
    router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    router.refresh();
  }
  return (
    <main className="soon"><div className="soon-panel">
      <Logo className="soon-logo" /><h1>Log in</h1>
      <form className="auth-form" onSubmit={onSubmit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        {msg ? <p className="auth-msg" role="alert">{msg}</p> : null}
        <button className="seal" type="submit" disabled={busy}><span className="seal-fill" /><span className="seal-label">{busy ? "Logging in…" : "Log in"}</span></button>
      </form>
      <p className="auth-links"><span>No account yet?</span><Link href="/register">Register</Link><Link href="/">Back to home</Link></p>
    </div></main>
  );
}