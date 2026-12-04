"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import logo from "@/images/mainlogo.png";

const navLinks = [
  { label: "About", href: "#about" },
  { label: "Why Us", href: "#why-us" },
  { label: "Premium", href: "#premium" },
  { label: "Contact Us", href: "#contact" },
  { label: "For Employers", href: "/employer" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goTo = (e, href) => {
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    e.preventDefault();
    setOpen(false);
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 72,
      behavior: "smooth",
    });
  };

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-0 right-0 left-0 z-50 w-full border-b transition-colors duration-300 ${scrolled
        ? "border-black/10 bg-[#F5F5EF]/95 backdrop-blur-md"
        : "border-transparent bg-transparent"
        }`}
    >
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_1fr] items-center px-5 md:h-[72px] md:grid-cols-[1fr_auto_1fr] md:px-8">
        <Link href="/" className="flex shrink-0 items-center justify-self-start">
          <Image
            src={logo}
            alt="Jobs Abroad"
            height={40}
            className="h-8 w-auto object-contain md:h-10"
            priority
          />
        </Link>

        <nav className="hidden items-center gap-8 lg:gap-10 md:flex">
          {navLinks.map((link) =>
            link.href.startsWith("#") ? (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => goTo(e, link.href)}
                className="group relative py-1 text-[15px] font-medium tracking-wide text-black"
              >
                {link.label}
                <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-black transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ) : (
              <Link
                key={link.label}
                href={link.href}
                className="group relative py-1 text-[15px] font-medium tracking-wide text-black"
              >
                {link.label}
                <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-black transition-transform duration-300 group-hover:scale-x-100" />
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center justify-end gap-3 md:gap-5">
          <Link
            href="/login"
            className="rounded-full bg-[#3B82F6] px-5 py-2.5 font-[family-name:var(--font-serif)] text-lg font-normal text-white transition-colors duration-300 hover:bg-black max-[425px]:hidden md:px-6"
          >
            Login
          </Link>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-black/15 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              {open ? (
                <path d="M4 4l10 10M14 4L4 14" stroke="black" strokeWidth="1.6" strokeLinecap="round" />
              ) : (
                <path d="M3 6h12M3 12h12" stroke="black" strokeWidth="1.6" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-black/10 bg-[#F5F5EF] md:hidden"
          >
            <div className="flex flex-col px-5 py-3">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="mt-3 mb-2 rounded-full bg-[#3B82F6] py-3 text-center font-[family-name:var(--font-serif)] text-lg text-white transition-colors duration-300 hover:bg-black min-[426px]:hidden"
              >
                Login
              </Link>
              {navLinks.map((link) =>
                link.href.startsWith("#") ? (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => goTo(e, link.href)}
                    className="border-b border-black/5 py-3.5 text-lg font-medium text-black last:border-0"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="border-b border-black/5 py-3.5 text-lg font-medium text-black last:border-0"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}