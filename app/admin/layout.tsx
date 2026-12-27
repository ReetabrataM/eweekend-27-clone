import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: profile } = await supabase.from("profiles").select("role,full_name,email").eq("id", user.id).maybeSingle();
  if (!profile || !["admin","super_admin"].includes(profile.role)) {
    return <main className="page-shell"><div className="page-inner"><section className="panel">
      <h1>Admins only</h1>
      <p>You are signed in as {user.email} with role <strong>{profile?.role || "student"}</strong>.</p>
      <p className="muted">Ask a super admin to promote you: Admin → Users → change role to Admin. Then refresh.</p>
      <div className="btn-row"><Link className="seal" href="/dashboard"><span className="seal-fill"/><span className="seal-label">My dashboard</span></Link></div>
    </section></div></main>;
  }
  const tabs = [["/admin","Overview"],["/admin/users","Users"],["/admin/questions","Questions"],["/admin/registrations","Registrations"],["/admin/exams","Exams"],["/admin/proctoring","Proctoring"]];
  return <main className="page-shell"><div className="page-inner">
    <section className="panel"><p className="chip leader">{profile.role === "super_admin" ? "Super admin" : "Admin"}</p>
      <h1 style={{fontSize:"clamp(2rem,5vw,3rem)"}}>Admin dashboard</h1>
      <p className="muted">Signed in as {profile.full_name || user.email}.</p>
      <nav className="tabs" aria-label="Admin">{tabs.map(([h,l])=><Link key={h} href={h}>{l}</Link>)}</nav>
    </section>
    {children}
  </div></main>;
}