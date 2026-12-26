"use client";
import { useRef } from "react";
import { photos } from "@/lib/gallery";
import Heading from "./Heading";
import { gsap, useGSAP, ScrollTrigger, MOTION_OK } from "@/lib/gsap";

// Repeat the set until the ring is full.
const slides = Array.from({ length: Math.max(8, photos.length) }, (_, i) => photos[i % photos.length]);

/** A turning 3D ring of photographs. Spins by itself, faster while you scroll, and can be dragged. */
export default function Gallery() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        const stage = root.current!.querySelector<HTMLElement>(".ring-stage")!;
        const ring = stage.querySelector<HTMLElement>(".ring")!;
        let angle = 0, boost = 0, dragX: number | null = null, visible = false;

        const tick = (_: number, dt: number) => {
          if (!visible) return;
          if (dragX === null) angle -= (dt / 1000) * (9 + boost);
          boost *= 0.94;
          ring.style.setProperty("--spin", `${angle}deg`);
        };
        gsap.ticker.add(tick);
        ScrollTrigger.create({
          trigger: stage, start: "top bottom", end: "bottom top",
          onToggle: (s) => { visible = s.isActive; },
          onUpdate: (s) => { boost = Math.min(Math.abs(s.getVelocity()) / 25, 70); },
        });
        gsap.fromTo(".ring-tilt", { rotateX: -34, scale: 0.6 }, {
          rotateX: -7, scale: 1, ease: "none",
          scrollTrigger: { trigger: stage, start: "top bottom", end: "center center", scrub: true },
        });

        const down = (e: PointerEvent) => { dragX = e.clientX; };
        const move = (e: PointerEvent) => {
          if (dragX === null) return;
          angle += (e.clientX - dragX) * 0.25;
          dragX = e.clientX;
        };
        const up = () => { dragX = null; };
        stage.addEventListener("pointerdown", down);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
        return () => {
          gsap.ticker.remove(tick);
          stage.removeEventListener("pointerdown", down);
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
        };
      });
    },
    { scope: root },
  );

  return (
    <section className="gallery" id="gallery" ref={root}>
      <header className="section-head">
        <Heading text="Moments on the wheel" />
        <p>Drag to spin. More photos are on the way.</p>
      </header>
      <div className="ring-stage">
        <div className="ring-tilt">
          <ul className="ring" style={{ "--n": slides.length } as React.CSSProperties}>
            {slides.map((p, i) => (
              <li key={i} style={{ "--i": i } as React.CSSProperties} aria-hidden={i >= photos.length}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={p.alt} draggable={false} />
                <span>{p.caption}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
