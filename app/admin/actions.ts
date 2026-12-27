"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Login required");
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!data || !["admin","super_admin"].includes(data.role)) throw new Error("Admin only");
  return { supabase, user, role: data.role };
}

export async function createQuestion(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const opts = [0,1,2,3].map(i=>String(formData.get(`opt${i}`)||"").trim());
  if (opts.some(o=>!o)) throw new Error("All 4 options are required");
  const { error } = await supabase.from("questions").insert({
    event_slug: String(formData.get("event_slug")), prompt: String(formData.get("prompt")||"").trim(),
    options: opts, correct_index: Number(formData.get("correct_index")||0),
    marks: Number(formData.get("marks")||1), sort_order: Number(formData.get("sort_order")||0),
    is_active: formData.get("is_active")==="on", created_by: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/questions");
}

export async function updateQuestion(id: string, formData: FormData) {
  const { supabase } = await requireAdmin();
  const opts = [0,1,2,3].map(i=>String(formData.get(`opt${i}`)||"").trim());
  const { error } = await supabase.from("questions").update({
    event_slug: String(formData.get("event_slug")), prompt: String(formData.get("prompt")||"").trim(),
    options: opts, correct_index: Number(formData.get("correct_index")||0),
    marks: Number(formData.get("marks")||1), sort_order: Number(formData.get("sort_order")||0),
    is_active: formData.get("is_active")==="on", updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/questions");
}

export async function deleteQuestion(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("questions").delete().eq("id", id);
  revalidatePath("/admin"); revalidatePath("/admin/questions");
}

export async function bulkImportQuestions(slug: string, text: string) {
  const { supabase, user } = await requireAdmin();
  // Format: one question per block separated by blank lines.
  // Q: prompt / A) .. / B) .. / C) .. / D) .. / Answer: A|B|C|D
  const blocks = text.split(/\n\s*\n/).map(b=>b.trim()).filter(Boolean);
  let ok = 0, errors: string[] = [];
  for (const [i, block] of blocks.entries()) {
    const lines = block.split(/\r?\n/);
    const prompt = lines.find(l=>/^Q[:.)-]/i.test(l))?.replace(/^Q[:.)-]\s*/i,"").trim();
    const opt = (k:string)=>lines.find(l=>new RegExp(`^${k}[:.)-]\\s*`,"i").test(l))?.replace(new RegExp(`^${k}[:.)-]\\s*`,"i"),"").trim();
    const ansLine = lines.find(l=>/^answer/i.test(l))?.replace(/^answer[:=\s]+/i,"").trim().toUpperCase();
    const letters = ["A","B","C","D"];
    const ci = letters.indexOf(ansLine?.[0] || "");
    const options = [opt("A"),opt("B"),opt("C"),opt("D")];
    if (!prompt || options.some(o=>!o) || ci<0) { errors.push(`Block ${i+1}: missing Q/options/Answer`); continue; }
    const { error } = await supabase.from("questions").insert({ event_slug: slug, prompt, options, correct_index: ci, marks: 1, sort_order: 0, is_active: true, created_by: user.id });
    if (error) errors.push(`Block ${i+1}: ${error.message}`); else ok++;
  }
  revalidatePath("/admin"); revalidatePath("/admin/questions");
  return { ok, errors };
}

export async function updateUserRole(userId: string, role: string) {
  const { role: myRole } = await requireAdmin();
  if (myRole !== "super_admin" && role === "super_admin") throw new Error("Only a super admin can grant super admin");
  if (!["student","admin","super_admin"].includes(role)) throw new Error("Bad role");
  const admin = await createAdminClient();
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/users");
}
export async function updateProfile(userId: string, formData: FormData) {
  await requireAdmin();
  const admin = await createAdminClient();
  const { error } = await admin.from("profiles").update({ full_name: String(formData.get("full_name")||""), college: String(formData.get("college")||""), phone: String(formData.get("phone")||"") }).eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin"); revalidatePath("/admin/users");
}

export async function updateExamConfig(slug: string, formData: FormData) {
  const { supabase } = await requireAdmin();
  const durationMinutes = Number(formData.get("duration_minutes"));
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 240) {
    throw new Error("Exam duration must be between 1 and 240 minutes.");
  }
  const opensRaw = String(formData.get("opens_at") || "").trim();
  const closesRaw = String(formData.get("closes_at") || "").trim();
  const opensAt = opensRaw ? new Date(`${opensRaw}:00Z`).toISOString() : null;
  const closesAt = closesRaw ? new Date(`${closesRaw}:00Z`).toISOString() : null;
  if (opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) throw new Error("Closing time must be after opening time.");
  const { error } = await supabase.from("exam_configs").update({
    duration_seconds: durationMinutes * 60,
    opens_at: opensAt,
    closes_at: closesAt,
    is_published: formData.get("is_published") === "on",
    updated_at: new Date().toISOString(),
  }).eq("event_slug", slug);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/exams");
  revalidatePath(`/quiz/${slug}`);
}

export async function setExamLive(slug: string, live: boolean) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("exam_configs").update({ is_published: live, updated_at: new Date().toISOString() }).eq("event_slug", slug);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/exams");
  revalidatePath("/dashboard");
  revalidatePath(`/quiz/${slug}`);
}
