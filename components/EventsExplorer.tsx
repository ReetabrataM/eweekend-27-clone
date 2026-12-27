"use client";

import Link from "next/link";
import { useEffect } from "react";
import { eventMeta, type EventInfo } from "@/lib/events";

export default function EventsExplorer({ events }: { events: EventInfo[] }) {
  useEffect(() => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".event-explorer-card"));
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add("is-in-view");
    }), { threshold: .08, rootMargin: "0px 0px -8% 0px" });
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="events-explorer">
      <div className="events-intro dashboard-reveal">
        <p className="eyebrow">Four ways to make your mark</p>
        <h1>Choose your arena<span className="title-dot">.</span></h1>
        <p className="events-lede">Every event is a different kind of pressure. Hover the cards, pick a challenge, and open its full brief.</p>
      </div>
      <div className="event-explorer-grid">
        {events.map((event, index) => (
          <Link href={`/events/${event.slug}`} key={event.slug} className="event-explorer-card" style={{ "--card-index": index } as React.CSSProperties} onPointerMove={(e) => { const card = e.currentTarget; const rect = card.getBoundingClientRect(); card.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`); card.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`); }} onPointerLeave={(e) => { e.currentTarget.style.removeProperty("--mx"); e.currentTarget.style.removeProperty("--my"); }}>
            <div className="event-card-art-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={event.card} alt={event.name} className="event-explorer-art" />
              <span className="event-card-index">0{index + 1}</span>
              <span className="event-card-spark" aria-hidden />
            </div>
            <div className="event-explorer-copy">
              <p className="eyebrow">{event.tagline}</p>
              <h2>{event.name}</h2>
              <p className="muted">{eventMeta[event.slug]?.teamSize} · {eventMeta[event.slug]?.prelim}</p>
              <span className="orbit-button"><span>Open event brief</span><b>↗</b></span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
