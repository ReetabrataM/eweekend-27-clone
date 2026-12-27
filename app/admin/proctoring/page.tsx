import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { events } from "@/lib/events";

export const metadata = { title: "Admin · Proctoring" };
export const instant = false;

const labels: Record<string, string> = {
  tab_hidden: "Tab hidden / switched", window_blur: "Browser window lost focus", fullscreen_exit: "Fullscreen exited",
  copy_blocked: "Copy blocked", paste_blocked: "Paste blocked", cut_blocked: "Cut blocked",
  context_menu_blocked: "Context menu blocked", shortcut_blocked: "Restricted shortcut blocked",
  network_offline: "Network disconnected", network_online: "Network reconnected",
  webcam_face_missing: "Face not visible for 8+ seconds", webcam_multiple_faces: "Multiple faces visible for 3+ seconds",
  webcam_camera_interrupted: "Webcam stream interrupted", webcam_camera_started: "Webcam monitoring started",
  webcam_phone_detected: "Possible mobile phone visible (automated alert)",
};

export default async function Page() {
  await connection();
  const supabase = await createClient();
  const { data: eventsLog, error } = await supabase.from("proctor_events").select("id,attempt_id,user_id,event_type,severity,created_at,profiles:user_id(full_name,email)").order("created_at", { ascending: false }).limit(500);
  const attemptIds = Array.from(new Set((eventsLog || []).map((item: any) => item.attempt_id)));
  const { data: attempts } = attemptIds.length ? await supabase.from("quiz_attempts").select("id,event_slug").in("id", attemptIds) : { data: [] };
  const slugByAttempt = new Map<string, string>((attempts || []).map((a: any) => [a.id, a.event_slug] as [string, string]));
  return <>
    <section className="panel">
      <h2>Browser and webcam proctoring activity</h2>
      <p className="muted">Events are review signals, not automatic proof of misconduct. Browser and face-detection events can have false positives. Webcam frames are processed locally and never recorded or uploaded. Review the full attempt context before taking action.</p>
      {error ? <p className="auth-msg">Could not load proctoring events: {error.message}</p> : null}
      <div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Student</th><th>Event</th><th>Severity</th><th>Competition</th><th>Recorded at</th><th>Attempt</th></tr></thead><tbody>
        {(eventsLog || []).map((item: any) => <tr key={item.id}>
          <td>{item.profiles?.full_name || item.profiles?.email || item.user_id}</td>
          <td>{labels[item.event_type] || item.event_type}</td>
          <td>{item.severity}</td>
          <td>{events.find(e => e.slug === slugByAttempt.get(item.attempt_id))?.name || "—"}</td>
          <td>{new Date(item.created_at).toLocaleString()}</td>
          <td><code>{item.attempt_id.slice(0, 8)}</code></td>
        </tr>)}
      </tbody></table></div>
      {!eventsLog?.length && !error ? <p className="muted">No proctoring events have been recorded yet.</p> : null}
      <p className="muted">Showing the latest 500 events.</p>
    </section>
  </>;
}
