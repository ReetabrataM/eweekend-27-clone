"use client";
import { useRef } from "react";
import SealButton from "./SealButton";
import Logo from "./Logo";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

export default function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from(".brush", { scaleX: 0, transformOrigin: "0 50%", duration: 0.7, ease: "power4.inOut", delay: 0.1 });
        gsap.from(".hero h1", { clipPath: "inset(0 100% 0 0)", x: -60, rotateY: -35, duration: 1.3, ease: "expo.out", delay: 0.45 });
        gsap.from(".hero-after > *", { y: 24, opacity: 0, stagger: 0.12, duration: 0.8, delay: 1.1 });

        // The title lifts away while the night-time ridge climbs over the painting.
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: root.current, start: "top top", end: "+=110%", scrub: true, pin: true },
          })
          .to(".hero-title", { yPercent: -70, opacity: 0, duration: 0.6 }, 0)
          .fromTo(".ridge-far", { yPercent: 0 }, { yPercent: -95, duration: 1 }, 0)
          .fromTo(".ridge-near", { yPercent: 0 }, { yPercent: -96, duration: 0.9 }, 0.1);
      });
    },
    { scope: root },
  );

  return (
    <section className="hero" ref={root}>
      <div className="hero-title">
        <svg className="brush" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden>
          <path d="M22 46 96 20l8 26 90-34 6 30 118-24-4 30 70-8-22 40 34 12-48 22 30 26-84 6 8 34-96-12-14 36-52-30-84 26 14-42-66 4 40-40-36-18 46-18z" />
        </svg>
        <h1>
          <Logo />
        </h1>
        <div className="hero-after">
          <p className="hero-sub">E-Weekend 2026: a celebration of ideas, ambition and entrepreneurship.</p>
          <p className="hero-date">Dates: TBD</p>
          <SealButton href="/register">Register now</SealButton>
        </div>
      </div>
      {(["far", "near"] as const).map((d) => (
        <svg key={d} className={`ridge ridge-${d}`} viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden>
          <path d={d === "far"
            ? "M0 110 90 60l70 40 60-70 80 90 130 50 160 20 170-30 120 30 110-90 70 20 90-70 110 80 180-60V900H0Z"
            : "M0 150 120 120l60 60 140 10 90 70 180 10 130-40 150 50 140-60 90 10 100-90 120 30 120-90V900H0Z"} />
        </svg>
      ))}
    </section>
  );
}
