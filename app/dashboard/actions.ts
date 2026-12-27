"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function searchUsersForTeam(name: string, eventSlug: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Your session has expired. Please log in again.");
  const admin = await createAdminClient();
  const baseQuery = () => admin.from("profiles").select("id,email,full_name,phone").ilike("full_name", `%${name.trim()}%`).order("full_name").limit(8);
  let { data: profiles, error } = await admin.from("profiles")
    .select("id,email,full_name,phone,department,year")
    .ilike("full_name", `%${name.trim()}%`)
    .order("full_name")
    .limit(8);
  // Older connected databases may not have received the profile-details migration yet.
  // Search still works; missing fields are rendered as “not added” until the migration is applied.
  if (error && /department|year|column/i.test(error.message)) {
    const fallback = await baseQuery();
    profiles = fallback.data as any;
    error = fallback.error;
  }
  if (error) throw new Error(error.message);
  const users = await Promise.all((profiles || []).map(async (profile: any) => {
    const { data: memberships } = await admin.from("team_members")
      .select("status,teams(event_slug)")
      .eq("user_id", profile.id);
    const registered = (memberships || []).some((membership: any) => membership.teams?.event_slug === eventSlug && ["accepted", "pending"].includes(membership.status));
    return { ...profile, registeredForEvent: registered };
  }));
  return users;
}

export async function sendTeamInvite(teamId: string, teammateId: string, maxMembers: number) {
  const fail = (message: string) => ({ ok: false as const, message });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Your session has expired. Please log in again.");
  const admin = await createAdminClient();
  const { data: team, error: teamError } = await admin.from("teams").select("id,leader_id,event_slug").eq("id", teamId).maybeSingle();
  if (teamError) return fail(teamError.message);
  if (!team || team.leader_id !== user.id) return fail("Only the team leader can send invitations.");
  if (teammateId === user.id) return fail("You are already the team leader.");

  const { data: existingForTeam, error: membershipError } = await admin.from("team_members")
    .select("status").eq("team_id", teamId).eq("user_id", teammateId).maybeSingle();
  if (membershipError) return fail(membershipError.message);
  if (existingForTeam?.status === "pending") return fail("Invitation already sent — it is waiting for your teammate to accept.");
  if (existingForTeam?.status === "accepted") return fail("This teammate is already on your team.");

  const { count, error: countError } = await admin.from("team_members").select("user_id", { count: "exact", head: true }).eq("team_id", teamId).in("status", ["accepted", "pending"]);
  if (countError) return fail(countError.message);
  if ((count || 0) >= maxMembers) return fail(`This team already has ${maxMembers} people including pending invites.`);

  const { data: person, error: personError } = await admin.from("profiles").select("id,full_name").eq("id", teammateId).maybeSingle();
  if (personError) return fail(personError.message);
  if (!person) return fail("That registered profile could not be found.");
  const { error } = await admin.from("team_members").insert({ team_id: teamId, user_id: teammateId, role: "member", status: "pending" });
  if (error) return fail(error.code === "23505" ? "Invitation already exists for this teammate." : error.message);
  revalidatePath("/dashboard");
  return { ok: true as const, message: `Invite sent to ${person.full_name || "your teammate"}.` };
}

export async function saveOwnProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Your session has expired. Please log in again.");

  const fullName = String(formData.get("full_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const department = String(formData.get("department") || "").trim();
  if (!fullName || !phone || !department) throw new Error("Name, phone number and department are required.");

  const admin = await createAdminClient();
  const { error } = await admin.from("profiles").update({
    full_name: fullName,
    phone,
    department,
    year: "UG1",
  }).eq("id", user.id);
  if (error && /department|year|column/i.test(error.message)) {
    const fallback = await admin.from("profiles").update({ full_name: fullName, phone }).eq("id", user.id);
    if (fallback.error) throw new Error(fallback.error.message);
  } else if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard");
  revalidatePath("/events", "layout");
}
