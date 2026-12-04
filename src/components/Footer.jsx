"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import Image from "next/image";
import logo from "@/images/mainlogo.png";
import { FiArrowUpRight } from "react-icons/fi";
import { IoCallOutline, IoMailOutline, IoLocationOutline } from "react-icons/io5";

const ADDRESS = "30 Eglinton Ave W, Mississauga, ON L5R 3E7, Canada";
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(ADDRESS);
const PHONE_DISPLAY = "+1 437-967-3178";
const PHONE_HREF = "tel:+14379673178";
const INFO_EMAIL = "info@thejobsabroad.com";
const SUPPORT_EMAIL = "support@thejobsabroad.com";

const ease = [0.22, 1, 0.36, 1];

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Why JobsAbroad", href: "#why-us" },
  { label: "Premium Service", href: "#premium" },
  { label: "Contact", href: "#contact" },
];

const candidateLinks = [
  { label: "Create Profile", href: "/login" },
  { label: "1:1 Consultation", href: "#premium" },
  { label: "How It Works", href: "#why-us" },
  { label: "Get Hired Fast", href: "/login" },
];

const CuteRightRibbon = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute -right-4 -bottom-12 z-0 hidden h-52 w-60 -rotate-12 opacity-90 sm:-right-3 sm:-bottom-14 sm:h-60 sm:w-68 min-[630px]:block"
  >
    <svg
      viewBox="0 0 340 280"
      fill="none"
      className="h-full w-full"
    >
      <path
        d="M 10 295
           C 55 235, 95 165, 82 110
           C 70 65, 32 88, 58 142
           C 88 202, 175 215, 250 175
           C 305 145, 295 75, 252 85
           C 212 94, 240 185, 345 245"
        stroke="#000000"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const Footer = () => {
  return (
    <footer className="relative w-full bg-[#F5F5EF] px-3 pt-4 pb-6 text-black sm:px-6">
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        whileInView={{ y: 0, opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.65, ease }}
        className="relative mx-auto max-w-7xl overflow-hidden rounded-[24px] border border-black/15 border-t-[7px] border-t-[#0D0D0D] bg-[#F5F5EF]"
      >
        <CuteRightRibbon />

        <div className="relative z-10 px-5 py-12 sm:px-10 sm:py-14 lg:px-12">
          {/*
            Under 400px: one column
            400px - 449px: two columns (Navigation | For Talent, Reach Us underneath)
            450px - 1023px: three columns (Navigation | For Talent | Reach Us)
            1024px and up: original four-column desktop layout
          */}
          <div className="grid grid-cols-1 gap-x-4 gap-y-8 border-b border-black/12 pb-10 min-[400px]:grid-cols-2 min-[450px]:grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1.4fr)] sm:gap-x-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)_minmax(0,0.75fr)_minmax(0,1.15fr)]">
            <div className="col-span-full space-y-4 lg:col-span-1">
              <Link href="/" className="inline-block">
                <Image
                  src={logo}
                  alt="Jobs Abroad"
                  height={40}
                  className="h-9 w-auto object-contain sm:h-10"
                />
              </Link>

              <p className="max-w-xs text-sm leading-relaxed text-black/75">
                Dedicated 1:1 career consultants helping ambitious talent land
                verified international opportunities without endless forms.
              </p>

              <div className="pt-1">
                <Link
                  href="/login"
                  className="group inline-flex items-center gap-3 rounded-full bg-[#0D0D0D] px-5 py-2.5 text-xs font-semibold text-[#F5F5EF] transition-colors hover:bg-[#0A84FF]"
                >
                  <span>Start Your Journey</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F5F5EF] text-black transition-transform group-hover:rotate-45">
                    <FiArrowUpRight size={13} />
                  </span>
                </Link>
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-black">
                Navigation
              </p>
              <ul className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                {quickLinks.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-xs font-medium text-black/75 transition-colors hover:text-[#0A84FF] sm:text-sm"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-black">
                For Talent
              </p>
              <ul className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                {candidateLinks.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-xs font-medium text-black/75 transition-colors hover:text-[#0A84FF] sm:text-sm"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 space-y-3.5 min-[400px]:col-span-2 min-[450px]:col-span-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-black">
                Reach Us
              </p>

              <div className="space-y-2.5 text-xs sm:text-sm">
                <a
                  href={PHONE_HREF}
                  className="flex items-center gap-2 font-medium text-black/80 transition-colors hover:text-[#0A84FF] sm:gap-2.5"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white sm:h-7 sm:w-7">
                    <IoCallOutline size={13} />
                  </span>
                  <span className="min-w-0">{PHONE_DISPLAY}</span>
                </a>

                <div className="flex items-start gap-2 sm:gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white sm:h-7 sm:w-7">
                    <IoMailOutline size={13} />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <a
                      href={`mailto:${INFO_EMAIL}`}
                      className="block font-medium text-black/80 transition-colors [overflow-wrap:anywhere] hover:text-[#0A84FF]"
                    >
                      {INFO_EMAIL}
                    </a>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="block font-medium text-black/80 transition-colors [overflow-wrap:anywhere] hover:text-[#0A84FF]"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </div>
                </div>

                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2 font-medium text-black/80 transition-colors hover:text-[#0A84FF] sm:gap-2.5"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white sm:h-7 sm:w-7">
                    <IoLocationOutline size={13} />
                  </span>
                  <span className="min-w-0 leading-snug">{ADDRESS}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 items-center gap-3 text-xs text-black/75 sm:grid-cols-3">
            <p className="text-center sm:text-left">
              © 2025 JobsAbroad. All rights reserved.
            </p>
            <div className="flex flex-nowrap items-center justify-center gap-4 text-[11px] font-semibold whitespace-nowrap text-black sm:gap-6 sm:text-xs">
              <Link href="/privacy" className="transition-colors hover:text-[#0A84FF]">
                Privacy Policy
              </Link>
              <Link href="/terms" className="transition-colors hover:text-[#0A84FF]">
                Terms of Service
              </Link>
            </div>
            <div className="hidden sm:block" />
          </div>
        </div>
      </motion.div>
    </footer>
  );
};

export default Footer;