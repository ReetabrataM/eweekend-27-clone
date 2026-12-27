"use client";

import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

export default function DashboardMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add(MOTION_OK, () => {
      gsap.utils.toArray<HTMLElement>(".dashboard-reveal").forEach((element, index) => {
        gsap.fromTo(element, { opacity: 0, y: 42, rotateX: 5 }, {
          opacity: 1, y: 0, rotateX: 0, duration: .75, delay: index * .04, ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 86%", toggleActions: "play none none reverse" },
        });
      });
      gsap.fromTo(".dashboard-hero-orb", { scale: .7, rotate: -20 }, {
        scale: 1, rotate: 0, duration: 1.2, ease: "elastic.out(1, .7)",
        scrollTrigger: { trigger: root.current, start: "top 90%", once: true },
      });
    });
  }, { scope: root });
  return <div ref={root} className="dashboard-motion">{children}</div>;
}
