"use client";
import { useRef } from "react";
import SealButton from "./SealButton";
import Heading from "./Heading";
import Logo from "./Logo";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

export default function Finale() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.fromTo(".monolith", { rotateY: -540, scale: 0.4 }, {
          rotateY: 0, scale: 1, ease: "power1.out",
          scrollTrigger: { trigger: root.current, start: "top 85%", end: "center 55%", scrub: 0.6 },
        });
      });
    },
    { scope: root },
  );

  return (
    <section className="finale" ref={root}>
      <div className="copy">
        <Logo className="finale-logo" />
        <Heading text="Make your move" />
        <p>Think differently, challenge yourself and stand apart from the crowd.</p>
        <SealButton href="/register">Register for E-Weekend</SealButton>
      </div>
      <div className="monolith-stage" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <i className="firefly" key={i} style={{ left: `${(i * 53) % 100}%`, top: `${(i * 37) % 100}%`, animationDelay: `${-i * 0.7}s` }} />
        ))}
        <div className="monolith">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/fuji.webp" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="back" src="/art/card-back.webp" alt="" />
        </div>
      </div>
    </section>
  );
}
