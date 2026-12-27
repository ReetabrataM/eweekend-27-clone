"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { EventInfo } from "@/lib/events";

export default function EventFinder({ events }: { events: EventInfo[] }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const cards = root.current?.querySelectorAll<HTMLElement>(".arena-card");
    if (!cards) return;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add("arena-card-visible");
    }), { threshold: .2 });
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return <section ref={root} className="arena-section dashboard-reveal">
    <div className="arena-section-heading"><div><p className="eyebrow">CHOOSE YOUR ARENA</p><h2>Find your next challenge</h2><p>Four arenas. Four ways to leave a mark.</p></div><span className="arena-heading-mark">SCROLL TO EXPLORE <b>↓</b></span></div>
    <div className="arena-grid">{events.map((event, index) => <Link key={event.slug} className="arena-card" href={`/events/${event.slug}`} style={{ "--arena-index": index } as React.CSSProperties} onPointerMove={(e) => { const card = e.currentTarget; const rect = card.getBoundingClientRect(); card.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`); card.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`); card.style.setProperty("--rx", `${((e.clientY - rect.top) / rect.height - .5) * -5}deg`); card.style.setProperty("--ry", `${((e.clientX - rect.left) / rect.width - .5) * 5}deg`); }} onPointerLeave={(e) => { ["--mx", "--my", "--rx", "--ry"].forEach((name) => e.currentTarget.style.removeProperty(name)); }}>
      <div className="arena-art"><img src={event.card} alt="" /><span className="arena-number">0{index + 1}</span><span className="arena-art-shine" /></div>
      <div className="arena-card-body"><span className="arena-type">{event.tagline}</span><h3>{event.name}</h3><p>{event.description}</p><span className="arena-cta">Explore arena <b>↗</b></span></div>
    </Link>)}</div>
  </section>;
}
