"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function submitQuiz(slug: string, answers: Record<string, number>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/quiz/${slug}`);
  // score with admin client so correct_index is never sent to the browser in a student-readable way
  const admin = await createAdminClient();
  const { data: qs } = await admin.from("questions").select("id, correct_index, marks").eq("event_slug", slug).eq("is_active", true);
  const list = qs || [];
  let score = 0;
  for (const q of list) {
    if (answers[q.id] === q.correct_index) score += (q as any).marks || 1;
  }
  const total = list.reduce((s:any,q:any)=>s+((q as any).marks||1),0);
  const { data: att } = await supabase.from("quiz_attempts").select("id").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
  if (att) {
    await supabase.from("quiz_attempts").update({ answers, score, total, status: "submitted", submitted_at: new Date().toISOString() }).eq("id", att.id);
  } else {
    await supabase.from("quiz_attempts").insert({ user_id: user.id, event_slug: slug, answers, score, total, status: "submitted", submitted_at: new Date().toISOString() });
  }
  revalidatePath(`/quiz/${slug}`); revalidatePath("/dashboard"); revalidatePath(`/events/${slug}`);
  redirect(`/quiz/${slug}?done=1`);
}

export async function saveProgress(slug: string, answers: Record<string, number>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: att } = await supabase.from("quiz_attempts").select("id,status").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
  if (!att) await supabase.from("quiz_attempts").insert({ user_id: user.id, event_slug: slug, answers, status: "in_progress" });
  else if (att.status !== "submitted") await supabase.from("quiz_attempts").update({ answers }).eq("id", att.id);
}