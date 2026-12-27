"use client";

import { useFormStatus } from "react-dom";
import { saveOwnProfile } from "@/app/dashboard/actions";

function SaveProfileButton() {
  const { pending } = useFormStatus();
  return (
    <button className="seal" type="submit" disabled={pending}>
      <span className="seal-fill" /><span className="seal-label">{pending ? "Saving…" : "Save profile"}</span>
    </button>
  );
}

export default function ProfileCompletion({ profile, email }: { profile: any; email: string }) {
  const complete = Boolean(profile?.full_name && profile?.email && profile?.phone && profile?.department && profile?.year);
  return (
    <section className={`panel profile-panel ${complete ? "profile-complete" : "profile-incomplete"}`}>
      <div className="profile-panel-heading">
        <div>
          <p className="eyebrow">Identity card</p>
          <h2>{complete ? "Profile complete" : "Complete your profile"}</h2>
        </div>
        <span className="profile-status">{complete ? "✦ Verified" : "◌ Incomplete"}</span>
      </div>
      <p className="muted">{complete ? "Your details are ready for team discovery and registration." : "Add these details before you build a team. Your email is already connected to this account."}</p>
      <form action={saveOwnProfile} className="auth-form profile-form">
        <div className="grid2">
          <label className="field">Full name<input name="full_name" required defaultValue={profile?.full_name || ""} placeholder="Your name" /></label>
          <label className="field">Email<input value={profile?.email || email} readOnly aria-readonly="true" /></label>
        </div>
        <div className="grid2">
          <label className="field">Phone number<input name="phone" required inputMode="tel" defaultValue={profile?.phone || ""} placeholder="+91 …" /></label>
          <label className="field">Department<input name="department" required defaultValue={profile?.department || ""} placeholder="e.g. Computer Science" /></label>
        </div>
        <label className="field">Year<input name="year" value="UG1" readOnly aria-readonly="true" /></label>
        <SaveProfileButton />
      </form>
    </section>
  );
}
