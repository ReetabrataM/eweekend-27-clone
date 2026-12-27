"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventBySlug, eventMeta, registrationStatus } from "@/lib/events";

type Answers = Record<string, number>;
type ProctorEventType =
  | "tab_hidden" | "window_blur" | "fullscreen_exit" | "copy_blocked"
  | "paste_blocked" | "cut_blocked" | "context_menu_blocked"
  | "shortcut_blocked" | "network_offline" | "network_online"
  | "webcam_face_missing" | "webcam_multiple_faces" | "webcam_camera_interrupted" | "webcam_camera_started" | "webcam_phone_detected";

const eventTypes = new Set<ProctorEventType>([
  "tab_hidden", "window_blur", "fullscreen_exit", "copy_blocked", "paste_blocked",
  "cut_blocked", "context_menu_blocked", "shortcut_blocked", "network_offline", "network_online",
  "webcam_face_missing", "webcam_multiple_faces", "webcam_camera_interrupted", "webcam_camera_started", "webcam_phone_detected",
]);

async function currentUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Your session has expired. Please log in again.");
  return user;
}

async function eligibleTeam(admin: Awaited<ReturnType<typeof createAdminClient>>, userId: string, slug: string) {
  const meta = eventMeta[slug];
  if (!meta) throw new Error("Unknown competition.");
  const { data: led } = await admin.from("teams").select("id,event_slug").eq("event_slug", slug).eq("leader_id", userId).maybeSingle();
  let teamId = led?.id as string | undefined;
  if (!teamId) {
    const { data: memberships } = await admin.from("team_members").select("team_id").eq("user_id", userId).eq("status", "accepted");
    const ids = (memberships || []).map((m: any) => m.team_id);
    if (ids.length) {
      const { data: teams } = await admin.from("teams").select("id,event_slug").in("id", ids).eq("event_slug", slug).limit(1);
      teamId = teams?.[0]?.id;
    }
  }
  if (!teamId) throw new Error("Complete your team registration before starting this examination.");
  const { count, error } = await admin.from("team_members").select("user_id", { count: "exact", head: true }).eq("team_id", teamId).eq("status", "accepted");
  if (error || registrationStatus(slug, count || 0) !== "complete") {
    throw new Error(`Your team must have ${meta.minMembers}–${meta.maxMembers} accepted members before the examination opens.`);
  }
  return teamId;
}

function sanitizeAnswers(input: unknown, validQuestions: Map<string, number>): Answers {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const result: Answers = {};
  for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
    if (validQuestions.has(id) && Number.isInteger(value) && Number(value) >= 0 && Number(value) < validQuestions.get(id)!) {
      result[id] = Number(value);
    }
  }
  return result;
}

async function activeQuestions(admin: Awaited<ReturnType<typeof createAdminClient>>, slug: string) {
  const { data, error } = await admin.from("questions").select("id,prompt,options,correct_index,marks,sort_order").eq("event_slug", slug).eq("is_active", true).order("sort_order", { ascending: true });
  if (error) throw new Error("Could not load the examination questions.");
  const rows = data || [];
  const valid = new Map<string, number>(rows.map((q: any) => [q.id, Array.isArray(q.options) ? q.options.length : 0] as [string, number]));
  return { rows, valid };
}

async function ensureAttemptSnapshot(admin: Awaited<ReturnType<typeof createAdminClient>>, attemptId: string, slug: string) {
  const { data: saved } = await admin.from("quiz_attempt_questions").select("id,question_id,prompt,options,correct_index,marks,sort_order").eq("attempt_id", attemptId).order("sort_order", { ascending: true });
  if (saved?.length) return saved;
  const { rows } = await activeQuestions(admin, slug);
  if (!rows.length) throw new Error("No active questions are available for this examination.");
  const { error } = await admin.from("quiz_attempt_questions").insert(rows.map((q: any) => ({
    attempt_id: attemptId, question_id: q.id, prompt: q.prompt, options: q.options,
    correct_index: q.correct_index, marks: q.marks || 1, sort_order: q.sort_order || 0,
  })));
  if (error) throw new Error("Could not freeze the examination question set.");
  const { data: snapshot, error: readError } = await admin.from("quiz_attempt_questions").select("id,question_id,prompt,options,correct_index,marks,sort_order").eq("attempt_id", attemptId).order("sort_order", { ascending: true });
  if (readError || !snapshot?.length) throw new Error("Could not load the examination question set.");
  return snapshot;
}

async function checkExamWindow(admin: Awaited<ReturnType<typeof createAdminClient>>, slug: string) {
  const { data: config, error } = await admin.from("exam_configs").select("duration_seconds,opens_at,closes_at,is_published").eq("event_slug", slug).maybeSingle();
  if (error || !config || !config.is_published) throw new Error("This examination is not currently published.");
  const now = Date.now();
  if (config.opens_at && now < new Date(config.opens_at).getTime()) throw new Error("This examination has not opened yet.");
  if (config.closes_at && now > new Date(config.closes_at).getTime()) throw new Error("The examination window has closed.");
  return config;
}

export async function startQuiz(slug: string) {
  if (!eventBySlug(slug)) return { ok: false as const, error: "Unknown competition." };
  try {
    const user = await currentUser();
    const admin = await createAdminClient();
    const { data: existing } = await admin.from("quiz_attempts").select("id,user_id,event_slug,team_id,answers,status,started_at,deadline_at,score,total").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    if (existing?.status === "submitted") return { ok: false as const, error: "You have already submitted this examination." };
    if (existing) {
      if (existing.deadline_at && new Date(existing.deadline_at).getTime() <= Date.now()) {
        await ensureAttemptSnapshot(admin, existing.id, slug);
        await finalizeAttempt(admin, existing.id, user.id, slug, existing.answers || {}, true);
        return { ok: false as const, error: "Your examination time has expired. Your saved answers have been submitted." };
      }
      if (!existing.deadline_at) {
        const { data: legacyConfig } = await admin.from("exam_configs").select("duration_seconds").eq("event_slug", slug).maybeSingle();
        const durationSeconds = legacyConfig?.duration_seconds || 1800;
        const deadlineDate = new Date(new Date(existing.started_at).getTime() + durationSeconds * 1000);
        const deadline = deadlineDate.toISOString();
        if (deadlineDate.getTime() <= Date.now()) {
          await ensureAttemptSnapshot(admin, existing.id, slug);
          await finalizeAttempt(admin, existing.id, user.id, slug, existing.answers || {}, true);
          return { ok: false as const, error: "Your examination time has expired. Your saved answers have been submitted." };
        }
        await admin.from("quiz_attempts").update({ deadline_at: deadline, last_activity_at: new Date().toISOString() }).eq("id", existing.id).eq("status", "in_progress");
        await ensureAttemptSnapshot(admin, existing.id, slug);
        return { ok: true as const, attemptId: existing.id, answers: existing.answers || {}, startedAt: existing.started_at, deadlineAt: deadline, resumed: true };
      }
      await ensureAttemptSnapshot(admin, existing.id, slug);
      return { ok: true as const, attemptId: existing.id, answers: existing.answers || {}, startedAt: existing.started_at, deadlineAt: existing.deadline_at, resumed: true };
    }

    const teamId = await eligibleTeam(admin, user.id, slug);
    const config = await checkExamWindow(admin, slug);
    const { rows: questions } = await activeQuestions(admin, slug);
    if (!questions.length) throw new Error("The organisers have not published questions for this competition yet.");

    const now = new Date();
    const deadlineAt = new Date(now.getTime() + config.duration_seconds * 1000).toISOString();
    const { data: attempt, error } = await admin.from("quiz_attempts").insert({
      user_id: user.id, event_slug: slug, team_id: teamId, answers: {}, status: "in_progress",
      started_at: now.toISOString(), deadline_at: deadlineAt, last_activity_at: now.toISOString(),
    }).select("id,answers,started_at,deadline_at").single();
    if (error || !attempt) {
      // Handle a simultaneous start request without creating a second attempt.
      const { data: raced } = await admin.from("quiz_attempts").select("id,answers,started_at,deadline_at,status").eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
      if (raced?.status === "in_progress" && raced.deadline_at) {
        return { ok: true as const, attemptId: raced.id, answers: raced.answers || {}, startedAt: raced.started_at, deadlineAt: raced.deadline_at, resumed: true };
      }
      throw new Error(error?.message || "Could not start your examination.");
    }
    await ensureAttemptSnapshot(admin, attempt.id, slug);
    revalidatePath(`/quiz/${slug}`);
    return { ok: true as const, attemptId: attempt.id, answers: attempt.answers || {}, startedAt: attempt.started_at, deadlineAt: attempt.deadline_at, resumed: false };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not start the examination." };
  }
}

export async function getQuizQuestions(slug: string, attemptId: string) {
  try {
    const user = await currentUser();
    const admin = await createAdminClient();
    const { data: attempt } = await admin.from("quiz_attempts").select("id,status,deadline_at").eq("id", attemptId).eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    if (!attempt || attempt.status !== "in_progress") throw new Error("This examination attempt is not active.");
    if (attempt.deadline_at && new Date(attempt.deadline_at).getTime() <= Date.now()) throw new Error("The examination time has expired.");
    const data = await ensureAttemptSnapshot(admin, attemptId, slug);
    return { ok: true as const, questions: data.map((q: any) => ({ id: q.question_id, prompt: q.prompt, options: q.options, marks: q.marks })) };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not load examination questions." };
  }
}

export async function saveProgress(slug: string, attemptId: string, input: Answers) {
  try {
    const user = await currentUser();
    const admin = await createAdminClient();
    const { data: attempt } = await admin.from("quiz_attempts").select("id,status,deadline_at,violation_count").eq("id", attemptId).eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    if (!attempt || attempt.status !== "in_progress") return { ok: false as const, error: "This examination is no longer active." };
    if (attempt.deadline_at && new Date(attempt.deadline_at).getTime() <= Date.now()) return { ok: false as const, error: "The examination time has expired." };
    const snapshot = await ensureAttemptSnapshot(admin, attemptId, slug);
    const valid = new Map<string, number>(snapshot.map((q: any) => [q.question_id, Array.isArray(q.options) ? q.options.length : 0] as [string, number]));
    const answers = sanitizeAnswers(input, valid);
    const { error } = await admin.from("quiz_attempts").update({ answers, last_activity_at: new Date().toISOString() }).eq("id", attemptId).eq("user_id", user.id).eq("status", "in_progress");
    if (error) throw error;
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save your answers." };
  }
}

export async function logProctorEvent(slug: string, attemptId: string, eventType: ProctorEventType) {
  try {
    if (!eventTypes.has(eventType)) return { ok: false as const };
    const user = await currentUser();
    const admin = await createAdminClient();
    const { data: attempt } = await admin.from("quiz_attempts").select("id,status,deadline_at,violation_count").eq("id", attemptId).eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    if (!attempt || attempt.status !== "in_progress") return { ok: false as const };
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await admin.from("proctor_events").select("id", { count: "exact", head: true }).eq("attempt_id", attemptId).gte("created_at", since);
    if ((count || 0) >= 30) return { ok: false as const };
    const severity = eventType === "network_offline" || eventType === "network_online" || eventType === "webcam_camera_started" ? "info" : "warning";
    const { error } = await admin.from("proctor_events").insert({
      attempt_id: attemptId, user_id: user.id, event_type: eventType, severity,
      details: { client_timestamp: new Date().toISOString() },
    });
    if (error) throw error;
    if (severity !== "info") {
      const { count: violations } = await admin.from("proctor_events").select("id", { count: "exact", head: true }).eq("attempt_id", attemptId).neq("severity", "info");
      await admin.from("quiz_attempts").update({ violation_count: violations || 0, last_activity_at: new Date().toISOString() }).eq("id", attemptId).eq("user_id", user.id).eq("status", "in_progress");
    }
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}

async function finalizeAttempt(admin: Awaited<ReturnType<typeof createAdminClient>>, attemptId: string, userId: string, slug: string, input: unknown, expired: boolean) {
  const rows = await ensureAttemptSnapshot(admin, attemptId, slug);
  const valid = new Map<string, number>(rows.map((q: any) => [q.question_id, Array.isArray(q.options) ? q.options.length : 0] as [string, number]));
  const answers = sanitizeAnswers(input, valid);
  const score = rows.reduce((sum: number, q: any) => sum + (answers[q.question_id] === q.correct_index ? (q.marks || 1) : 0), 0);
  const total = rows.reduce((sum: number, q: any) => sum + (q.marks || 1), 0);
  const now = new Date().toISOString();
  const { data, error } = await admin.from("quiz_attempts").update({
    answers, score, total, status: "submitted", submitted_at: now, last_activity_at: now,
  }).eq("id", attemptId).eq("user_id", userId).eq("event_slug", slug).eq("status", "in_progress").select("id").maybeSingle();
  if (error) throw new Error("Could not submit the examination. Please contact the organisers.");
  revalidatePath(`/quiz/${slug}`); revalidatePath("/dashboard"); revalidatePath(`/events/${slug}`);
  return { submitted: Boolean(data), expired };
}

export async function submitQuiz(slug: string, attemptId: string, input: Answers, automatic = false) {
  try {
    const user = await currentUser();
    const admin = await createAdminClient();
    const { data: attempt } = await admin.from("quiz_attempts").select("id,status,deadline_at,answers").eq("id", attemptId).eq("user_id", user.id).eq("event_slug", slug).maybeSingle();
    if (!attempt) throw new Error("Examination attempt not found.");
    if (attempt.status === "submitted") return { ok: true as const, alreadySubmitted: true };
    const expired = Boolean(attempt.deadline_at && new Date(attempt.deadline_at).getTime() <= Date.now());
    const finalAnswers = expired || automatic ? (attempt.answers || {}) : input;
    await finalizeAttempt(admin, attemptId, user.id, slug, finalAnswers, expired);
    return { ok: true as const, alreadySubmitted: false };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not submit your examination." };
  }
}
