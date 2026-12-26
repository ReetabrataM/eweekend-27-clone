"use client";
import { useRef } from "react";
import Heading from "./Heading";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

/** Story on the left, carved gate on the right; scrolling flies through the gate. */
export default function Portal() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(`${MOTION_OK} and (min-width: 900px) and (min-height: 600px)`, () => {
        const gate = root.current!.querySelector<HTMLElement>(".gate")!;
        const world = root.current!.querySelector<HTMLElement>(".gate-world")!;
        const side = () => window.innerWidth * 0.23;
        // Keep the world seen through the ring exactly the size and place of its opening.
        const fit = () => {
          const r = gate.offsetWidth * Number(gsap.getProperty(gate, "scaleX")) * 0.32;
          world.style.clipPath = `circle(${r}px at calc(50% + ${gsap.getProperty(gate, "x")}px) 50%)`;
        };
        gsap.set(gate, { x: side, scale: 0.8 });
        gsap.set(".gate-frame", { rotate: -90 });
        fit();
        gsap
          .timeline({
            onUpdate: fit,
            defaults: { ease: "none" },
            scrollTrigger: { trigger: root.current, start: "top top", end: "+=230%", scrub: 0.5, pin: true, invalidateOnRefresh: true, onRefresh: fit },
          })
          .fromTo(".gate-frame", { rotate: -90 }, { rotate: 0, duration: 1 })
          .to(".story", { x: -120, autoAlpha: 0, duration: 0.6 }, 1.1)
          .to(gate, { x: 0, scale: 1, duration: 0.8, ease: "power1.inOut" }, 1.1)
          .to(gate, { scale: () => (Math.hypot(window.innerWidth, window.innerHeight) / gate.offsetWidth) * 2.1, duration: 1.8, ease: "power2.in" })
          .to(".lens", { autoAlpha: 0, duration: 0.7 }, "<0.3")
          .to(gate, { autoAlpha: 0, duration: 0.2 }, 3.7)
          .fromTo(".beyond", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8 }, 2.9)
          .to({}, { duration: 0.5 });
        return () => { world.style.clipPath = ""; };
      });
    },
    { scope: root },
  );

  return (
    <section className="portal" ref={root}>
      <div className="gate-world" aria-hidden>
        <p className="beyond">Choose your challenge</p>
      </div>
      <div className="gate" aria-hidden>
        <div className="lens">
          {["pitchgenix", "technokraft", "corporateclash", "databinge"].map((n, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={n} src={`/art/${n}.webp`} alt="" style={{ animationDelay: `${i * 3 - 12}s` }} />
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="gate-frame" src="/art/portal.webp" alt="" />
      </div>
      <div className="story">
        <Heading text="A weekend to turn ideas into action" />
        <p>
          JU E-Weekend brings keynote addresses, panel discussions and competitive events to the campus. The competitions
          are designed for Jadavpur University freshers: a first taste of pitching, real-world problem solving and
          product decisions.
        </p>
        <p>Meet peers, mentors and working professionals, and leave with more confidence than you came in with.</p>
        <ul>
          <li>Four competitions</li>
          <li>Keynotes</li>
          <li>Panel discussions</li>
        </ul>
      </div>
    </section>
  );
}
