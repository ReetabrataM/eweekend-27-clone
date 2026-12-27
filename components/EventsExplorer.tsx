"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { eventMeta, type EventInfo } from "@/lib/events";

const eventNotes: Record<string, string[]> = {
  pitchgenix: ["Shape a sharp idea", "Defend the market", "Pitch with conviction"],
  technokraft: ["Decode the challenge", "Make product calls", "Present the strategy"],
  "corporate-devs": ["Read the room", "Solve the case", "Make the board believe"],
  "data-binge": ["Find the signal", "Build the visual", "Tell the story"],
};

export default function EventsExplorer({ events }: { events: EventInfo[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".event-explorer-card"));
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add("is-in-view");
    }), { threshold: .16 });
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  const active = events.find((event) => event.slug === selected) || null;
  function openDetails(slug: string) {
    setSelected(slug);
    window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }

  return (
    <div className="events-explorer">
      <div className="events-intro dashboard-reveal">
        <p className="eyebrow">Four ways to make your mark</p>
        <h1>Choose your arena<span className="title-dot">.</span></h1>
        <p className="events-lede">Every event is a different kind of pressure. Hover the cards, pick a challenge, and let the details unfold below.</p>
        <div className="events-signal"><span className="signal-dot" /> Live event map <span className="signal-line" /></div>
      </div>
      <div className="event-explorer-grid">
        {events.map((event, index) => (
          <article key={event.slug} className={`event-explorer-card ${selected === event.slug ? "is-selected" : ""}`} style={{ "--card-index": index } as React.CSSProperties} onPointerMove={(e) => { const card = e.currentTarget; const rect = card.getBoundingClientRect(); card.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`); card.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`); }} onPointerLeave={(e) => { e.currentTarget.style.removeProperty("--mx"); e.currentTarget.style.removeProperty("--my"); }}>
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
              <button className="orbit-button" type="button" onClick={() => openDetails(event.slug)} aria-expanded={selected === event.slug}>
                <span>{selected === event.slug ? "Details open" : "Explore event"}</span><b>↗</b>
              </button>
            </div>
          </article>
        ))}
      </div>
      <section ref={detailRef} className={`event-detail-reveal ${active ? "is-open" : ""}`} aria-live="polite">
        {active ? (
          <>
            <div className="event-detail-kicker"><span className="eyebrow">Event dossier</span><span className="detail-rule" /></div>
            <div className="event-detail-layout">
              <div><p className="event-detail-number">{String(events.findIndex((event) => event.slug === active.slug) + 1).padStart(2, "0")}</p><h2>{active.name}</h2></div>
              <div className="event-detail-body"><p>{active.description}</p><div className="event-route">{(eventNotes[active.slug] || []).map((note, index) => <span key={note}><b>{index + 1}</b>{note}</span>)}</div><div className="btn-row"><Link className="seal" href={`/events/${active.slug}`}><span className="seal-fill" /><span className="seal-label">Open full brief</span></Link><button className="seal seal-ghost" type="button" onClick={() => setSelected(null)}><span className="seal-fill" /><span className="seal-label">Close dossier</span></button></div></div>
            </div>
          </>
        ) : <p className="event-detail-placeholder">Select an event to reveal its route.</p>}
      </section>
    </div>
  );
}
