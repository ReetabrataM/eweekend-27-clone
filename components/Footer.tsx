"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import Logo from "./Logo";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

const contacts = [
  { name: "Dr. Rajib Banerjee", role: "President, IIC JU", email: "rajib.bandyopadhyay@jadavpuruniversity.in" },
  { name: "Piyush Gupta", role: "Student Head, E-Cell JU", email: "studenthead@juecell.com" },
];

const links = [
  ["/events", "Events"],
  ["/#timeline", "Timeline"],
  ["/#gallery", "Gallery"],
  ["/dashboard", "Dashboard"],
  ["/register", "Register"],
];

function Contact({ name, role, email }: (typeof contacts)[number]) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(email).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }, () => {});
  return (
    <li className="contact">
      <div>
        <h3>{name}</h3>
        <p>{role}</p>
        <a href={`mailto:${email}`}>{email}</a>
      </div>
      <button onClick={copy} aria-label={`Copy ${name}'s email`}>
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </li>
  );
}

export default function Footer() {
  const root = useRef<HTMLElement>(null);

  // The sun comes up, the ridges part and the logo surfaces as the page ends.
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: ".horizon", start: "top bottom", end: "bottom 65%", scrub: 0.6 },
        });
        tl.fromTo(".sun", { yPercent: 75 }, { yPercent: 0 }, 0)
          .fromTo(".peak-far", { y: 70 }, { y: 0 }, 0)
          .fromTo(".peak-near", { y: 130 }, { y: 0 }, 0)
          .fromTo(".horizon-logo", { y: 120, scale: 0.7, opacity: 0 }, { y: 0, scale: 1, opacity: 1 }, 0);
      });
    },
    { scope: root },
  );

  return (
    <footer className="footer" ref={root}>
      <div className="horizon">
        <div className="sun" aria-hidden />
        <svg className="peak-far" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden>
          <path d="M0 230 190 150l90 34L470 60l40 22 44-20 190 130 130-50 110 44 200-132 110 92 146-46V330H0Z" />
        </svg>
        <div className="horizon-logo">
          <Logo />
        </div>
        <svg className="peak-near" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden>
          <path d="M0 210c140-60 250-20 380 20s240 40 380 0 270-70 400-10 200 30 280-10V330H0Z" />
        </svg>
      </div>

      <div className="footer-body">
        <div className="footer-intro">
          <h2>See you on campus</h2>
          <p>E-Weekend &rsquo;27 is run by the Jadavpur University Entrepreneurship Cell. Dates: TBD.</p>
        </div>
        <nav aria-label="Footer">
          {links.map(([href, label]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <ul className="contacts">
          {contacts.map((c) => <Contact key={c.email} {...c} />)}
        </ul>
      </div>

      <div className="footer-base">
        <p>&copy; 2026 JU Entrepreneurship Cell</p>
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top</button>
      </div>
    </footer>
  );
}
