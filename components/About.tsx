"use client";
import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

const manifesto =
  "We are a student-driven cell that cuts across faculties and curriculums, here to nurture the seeds of innovation sown in young minds. Workshops, mentorship, guest lectures and competitions: we build the room where an idea gets its first real test.";

const stamps = [
  ["Since 2016", "Founded on 20 July"],
  ["Startup Weekend", "Powered by Google"],
  ["Hult Prize", "Social enterprise challenge"],
  ["NASSCOM and Meta", "Voices at our events"],
];

const tapes = [
  { cls: "tape-a", text: "JU Entrepreneurship Cell", from: 0, to: -35 },
  { cls: "tape-b", text: "Pitch it. Build it. Ship it.", from: -35, to: 0 },
];

export default function About() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        tapes.forEach((t) => {
          gsap.fromTo(`.${t.cls} > div`, { xPercent: t.from }, {
            xPercent: t.to, ease: "none",
            scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 0.6 },
          });
        });
        gsap.fromTo(".manifesto span", { opacity: 0.14, filter: "blur(5px)" }, {
          opacity: 1, filter: "blur(0px)", stagger: 0.1, ease: "none",
          scrollTrigger: { trigger: ".manifesto", start: "top 82%", end: "bottom 50%", scrub: true },
        });
        gsap.from(".stamp", {
          scale: 2.6, rotate: (i) => (i % 2 ? 40 : -40), opacity: 0, ease: "back.out(1.4)", stagger: 0.18, duration: 0.7,
          scrollTrigger: { trigger: ".stamps", start: "top 80%", toggleActions: "play none none reverse" },
        });
      });
    },
    { scope: root },
  );

  return (
    <section className="about" id="about" ref={root}>
      <h2 className="sr-only">About the JU Entrepreneurship Cell</h2>
      <div className="tapes" aria-hidden>
        {tapes.map((t) => (
          <div className={`tape ${t.cls}`} key={t.cls}>
            <div>
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i}>{t.text}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="manifesto">
        {manifesto.split(" ").map((w, i) => (
          <span key={i}>{w} </span>
        ))}
      </p>
      <ul className="stamps">
        {stamps.map(([big, small]) => (
          <li className="stamp" key={big}>
            <strong>{big}</strong>
            <span>{small}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
