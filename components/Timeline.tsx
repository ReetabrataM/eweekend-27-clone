"use client";
import { useRef } from "react";
import { events } from "@/lib/events";
import Heading from "./Heading";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/gsap";

const all = events.map((e) => e.name);
const milestones = [
  { title: "Registration opens", text: "Sign up and pick the events you want.", tags: [] as string[] },
  { title: "Registration closes", text: "Last chance to get your name on the list.", tags: [] },
  { title: "Prelims", text: "The first round of every competition.", tags: all },
  { title: "Finals", text: "Qualifiers face off on campus.", tags: all },
  { title: "Keynotes and panels", text: "Speakers and industry leaders take the stage.", tags: [] },
];

/** A river of light winds between the milestones; a lantern travels it as you scroll. */
export default function Timeline() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const wrap = root.current!.querySelector<HTMLElement>(".river")!;
      const svg = wrap.querySelector("svg")!;
      const [bed, flow] = Array.from(svg.querySelectorAll("path"));
      const lantern = wrap.querySelector<HTMLElement>(".lantern")!;
      const items = Array.from(wrap.querySelectorAll<HTMLElement>(".mile"));
      let points: { x: number; y: number }[] = [];
      let length = 0;

      // Draw the curve through the real position of every coin.
      const build = () => {
        const box = wrap.getBoundingClientRect();
        points = items.map((li) => {
          const coin = li.querySelector<HTMLElement>(".coin")!;
          return { x: coin.offsetLeft + coin.offsetWidth / 2, y: li.offsetTop + coin.offsetTop + coin.offsetHeight / 2 };
        });
        let prev = { x: box.width / 2, y: 0 };
        let d = `M${prev.x} 0`;
        for (const p of [...points, { x: box.width / 2, y: box.height }]) {
          const mid = (prev.y + p.y) / 2;
          d += ` C${prev.x} ${mid} ${p.x} ${mid} ${p.x} ${p.y}`;
          prev = p;
        }
        svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
        bed.setAttribute("d", d);
        flow.setAttribute("d", d);
        length = flow.getTotalLength();
      };

      const travel = () => {
        const target = gsap.utils.clamp(0, wrap.offsetHeight, window.innerHeight * 0.6 - wrap.getBoundingClientRect().top);
        let lo = 0, hi = length;
        for (let i = 0; i < 18; i++) {
          const m = (lo + hi) / 2;
          if (flow.getPointAtLength(m).y < target) lo = m;
          else hi = m;
        }
        const pt = flow.getPointAtLength(lo);
        flow.style.strokeDasharray = `${length}`;
        flow.style.strokeDashoffset = `${length - lo}`;
        lantern.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
        items.forEach((li, i) => li.classList.toggle("lit", pt.y >= points[i].y - 4));
      };

      const redraw = () => { build(); travel(); };
      redraw();
      const observer = new ResizeObserver(redraw);
      observer.observe(wrap);

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        ScrollTrigger.create({ trigger: wrap, start: "top bottom", end: "bottom top", onUpdate: travel, onRefresh: redraw });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        items.forEach((li) => li.classList.add("lit"));
        flow.style.strokeDasharray = "none";
      });
      return () => observer.disconnect();
    },
    { scope: root },
  );

  return (
    <section className="timeline" id="timeline" ref={root}>
      <header className="section-head">
        <Heading text="The weekend, one step at a time" />
        <p>Every date is still to be announced.</p>
      </header>
      <div className="river">
        <svg aria-hidden preserveAspectRatio="none">
          <path className="bed" />
          <path className="flow" />
        </svg>
        <span className="lantern" aria-hidden />
        <ol>
          {milestones.map((m, i) => (
            <li className="mile" key={m.title}>
              <span className="coin" aria-hidden><span>{i + 1}</span></span>
              <article>
                <p className="date">TBD</p>
                <h3>{m.title}</h3>
                <p>{m.text}</p>
                {m.tags.length > 0 && (
                  <ul>
                    {m.tags.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
