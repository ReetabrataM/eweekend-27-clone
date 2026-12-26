"use client";
import Link from "next/link";
import { useRef } from "react";
import { gsap } from "@/lib/gsap";

/** Magnetic button with notched "lattice" corners and a petal burst. */
export default function SealButton({
  href,
  children,
  ghost = false,
  small = false,
}: {
  href: string;
  children: React.ReactNode;
  ghost?: boolean;
  small?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const b = ref.current!.getBoundingClientRect();
    gsap.to(ref.current, {
      x: (e.clientX - b.left - b.width / 2) * 0.25,
      y: (e.clientY - b.top - b.height / 2) * 0.35,
      duration: 0.4,
    });
  };
  const leave = () => gsap.to(ref.current, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1,0.4)" });

  return (
    <span className="seal-wrap" ref={ref} onPointerMove={move} onPointerLeave={leave}>
      <Link href={href} className={`seal${ghost ? " seal-ghost" : ""}${small ? " seal-small" : ""}`}>
        <span className="seal-fill" />
        <span className="seal-label">{children}</span>
      </Link>
      <span className="burst" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ "--a": `${i * 45}deg` } as React.CSSProperties} />
        ))}
      </span>
    </span>
  );
}
