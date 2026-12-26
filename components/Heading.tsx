"use client";
import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

/** A heading whose words swing up into place as it scrolls into view. */
export default function Heading({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from(ref.current!.querySelectorAll("i"), {
          yPercent: 115, rotate: 8, duration: 0.9, ease: "back.out(1.5)", stagger: 0.08,
          scrollTrigger: { trigger: ref.current, start: "top 90%", toggleActions: "play none none reverse" },
        });
      });
    },
    { scope: ref },
  );
  return (
    <h2 ref={ref} className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden>
          <span className="word"><i>{w}</i></span>{" "}
        </span>
      ))}
    </h2>
  );
}
