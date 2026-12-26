"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Heading from "./Heading";
import { events, schedule } from "@/lib/events";
import { gsap, useGSAP, ScrollTrigger, MOTION_OK } from "@/lib/gsap";

function tilt(e: React.PointerEvent<HTMLButtonElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const b = el.getBoundingClientRect();
  el.style.setProperty("--rx", `${(0.5 - (e.clientY - b.top) / b.height) * 14}deg`);
  el.style.setProperty("--ry", `${((e.clientX - b.left) / b.width - 0.5) * 18}deg`);
}
function untilt(e: React.PointerEvent<HTMLButtonElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

export default function Deck() {
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef(0);
  const [active, setActive] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const n = events.length;
  const current = events[active];
  const step = (d: number) => setActive((a) => (a + d + n) % n);

  useEffect(() => {
    const timer = window.setInterval(() => step(1), 4500);
    return () => window.clearInterval(timer);
  }, []);

  useGSAP(
    () => {
      ScrollTrigger.create({ trigger: ".carousel", start: "top 60%", onEnter: () => setRevealed(true) });
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from(".carousel", {
          y: 180, rotateX: 40, ease: "none",
          scrollTrigger: { trigger: root.current, start: "top bottom", end: "top 20%", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section className="deck" id="events" ref={root}>
      <Heading text="Draw your event" />
      <div
        className="carousel"
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          const dx = e.clientX - swipe.current;
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
        }}
      >
        {events.map((ev, i) => {
          const pos = ((i - active + 1 + n) % n) - 1; // -1 left, 0 centre, 1 right, 2 hidden
          return (
            <button
              key={ev.slug}
              className={`card pos${pos}${pos === 0 && revealed ? " face-up" : ""}`}
              tabIndex={pos === 2 ? -1 : 0}
              aria-hidden={pos === 2}
              aria-label={pos === 0 ? `${ev.name}: details` : `Show ${ev.name}`}
              onClick={() => (pos === 0 ? dialog.current?.showModal() : setActive(i))}
              onPointerMove={tilt}
              onPointerLeave={untilt}
            >
              <span className="tilt">
                <span className="flipper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="face" src={ev.card} alt="" draggable={false} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="face back" src="/art/card-back.webp" alt="" draggable={false} />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="caption" aria-live="polite" key={current.slug}>
        <h3>{current.name}</h3>
        <p>{current.description}</p>
        <span className="btn-row" style={{justifyContent:"center"}}><button className="text-button" onClick={() => dialog.current?.showModal()}>View schedule</button><Link className="seal seal-small" href={`/events/${current.slug}`} style={{textDecoration:"none"}}><span className="seal-fill"/><span className="seal-label">Open event page</span></Link></span>
      </div>

      <div className="controls" aria-label="Events auto-advance every 4.5 seconds">
        <span className="dashes">
          {events.map((ev, i) => (
            <button key={ev.slug} aria-label={ev.name} aria-current={i === active} onClick={() => setActive(i)} />
          ))}
        </span>
      </div>

      <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title" data-lenis-prevent onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div className="sheet-body">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.card} alt="" />
          <div>
            <h3 id="sheet-title">{current.name}</h3>
            <p>{current.description}</p>
            <dl>
              {schedule.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            <div className="sheet-actions">
              <Link className="seal seal-small" href={`/events/${current.slug}`}><span className="seal-fill" /><span className="seal-label">View event & register</span></Link>
              <button className="text-button" onClick={() => dialog.current?.close()}>Close</button>
            </div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
