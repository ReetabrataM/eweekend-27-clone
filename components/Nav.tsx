"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "./Logo";

const links = [
  ["/", "Home"],
  ["/events", "Events"],
  ["/#timeline", "Timeline"],
  ["/#gallery", "Gallery"],
  ["/dashboard", "Dashboard"],
] as const;

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`nav${scrolled || open ? " solid" : ""}`}>
      <Link href="/" className="brand">
        <Logo />
      </Link>
      <button className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <nav id="menu" className={open ? "open" : ""} aria-label="Main">
        {links.map(([href, label]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}>
            <span data-text={label}>{label}</span>
          </Link>
        ))}
        <Link className="outline-link" href="/register">Register</Link>
      </nav>
    </header>
  );
}
