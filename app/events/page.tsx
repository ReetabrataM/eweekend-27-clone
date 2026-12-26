import Link from "next/link";
import { events, eventMeta } from "@/lib/events";
export const metadata = { title: "Events" };

export default function Page() {
  return (
    <main className="page-shell"><div className="page-inner">
      <h1 style={{fontSize:"clamp(2.4rem,6vw,4.5rem)"}}>Events</h1>
      <p className="muted">Pick a competition. You can view every event before logging in — to register a team, log in first.</p>
      <div className="event-deck">
        {events.map(ev=>(
          <Link key={ev.slug} href={`/events/${ev.slug}`} className="event-deck-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="event-deck-img" src={ev.card} alt={ev.name} />
            <span className="event-deck-meta">
              <strong>{ev.name}</strong>
              <span>{ev.tagline}</span>
              <span className="chip">{eventMeta[ev.slug]?.teamSize}</span>
            </span>
          </Link>
        ))}
      </div>
    </div></main>
  );
}