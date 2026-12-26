import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { updateUserRole, updateProfile } from "../actions";


export const metadata = { title: "Admin · Users" };
export const instant = false;
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const { q } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("profiles").select("*").order("created_at",{ascending:false}).limit(200);
  if (q) query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  const { data: users } = await query;
  return <section className="panel"><h2>Users ({users?.length||0})</h2>
    <form method="get" className="auth-form" style={{gridTemplateColumns:"1fr auto",display:"grid"}}><input name="q" placeholder="Search email or name" defaultValue={q||""} /><button className="seal seal-small"><span className="seal-fill"/><span className="seal-label">Search</span></button></form>
    <div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>User</th><th>Role (RBAC)</th><th>Contact</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
    {(users||[]).map((u:any)=>(
      <tr key={u.id}><td>{u.full_name||"—"}<br/><span className="muted">{u.email}</span></td>
      <td><form action={async (fd: FormData)=>{ "use server"; await updateUserRole(u.id, String(fd.get("role"))); }}><select name="role" defaultValue={u.role} aria-label="Role"><option value="student">Student</option><option value="admin">Admin</option><option value="super_admin">Super admin</option></select><button className="text-button" type="submit">Save role</button></form></td>
      <td><form action={async (fd: FormData)=>{ "use server"; await updateProfile(u.id, fd); }} className="auth-form" style={{display:"grid",gap:8}}><input name="full_name" defaultValue={u.full_name||""} placeholder="Full name" /><input name="college" defaultValue={u.college||""} placeholder="College" /><input name="phone" defaultValue={u.phone||""} placeholder="Phone" /><button className="text-button" type="submit">Save details</button></form></td>
      <td>{new Date(u.created_at).toLocaleDateString()}</td><td><span className={`chip${u.role!=="student"?" leader":""}`}>{u.role}</span></td></tr>
    ))}
    </tbody></table></div>
  </section>;
}