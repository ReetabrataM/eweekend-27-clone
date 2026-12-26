"use client";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

/** The landscape painting. The camera travels down it as the page scrolls. */
export default function Backdrop() {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useGSAP(
    () => {
      const img = root.current!.querySelector("img")!;
      const veil = root.current!.querySelector(".veil");
      gsap.set(img, { x: 0, xPercent: -50, y: 0, scale: 1, transformOrigin: "50% 0" });
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const end = 1.65;
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              start: 0,
              end: "max",
              scrub: 0.6,
              invalidateOnRefresh: true,
              refreshPriority: -1,
            },
          })
          .to(img, { scale: end, y: () => -(img.offsetHeight * end - window.innerHeight) }, 0)
          .fromTo(veil, { opacity: 0 }, { opacity: 0.5 }, 0);
      });
    },
    { scope: root, dependencies: [pathname], revertOnUpdate: true },
  );

  return (
    <div className="backdrop" ref={root} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/landscape.webp" alt="" fetchPriority="high" />
      <div className="veil" />
    </div>
  );
}
