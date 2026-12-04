"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import premiumImg from "@/images/premium.jpg";
import why1 from "@/images/why-1.png";
import why2 from "@/images/why-2.png";
import why3 from "@/images/why-3.png";
import why4 from "@/images/why-4.png";

const BRAND_BLUE = "#0A84FF";
const ease = [0.22, 1, 0.36, 1];

const oldWay = [
  {
    label: "Manual Applications:",
    text: "You spend hours filling the same forms on ten different sites, hoping someone notices.",
  },
  {
    label: "No Guidance:",
    text: "No one tells you which jobs actually fit your skills, so you apply blind and hope.",
  },
  {
    label: "Silence After Applying:",
    text: "You wait weeks for a reply that never comes — no status, no feedback, no closure.",
  },
];

const newWay = [
  {
    label: "A Consultant Just For You:",
    text: "Our unique 1:1 consultation pairs you with a real person working only your case — not a forum, not a group chat.",
  },
  {
    label: "You Study, We Apply:",
    text: "You never touch an application form. You focus on preparing — we handle the searching and applying for you.",
  },
  {
    label: "We Hand You The Interview:",
    text: "Our team works your case until an interview call is in hand. You just show up ready to say yes.",
  },
];

const steps = [
  {
    title: "You Go Premium",
    text: "One simple upgrade puts a real career consultant on your case — not a support queue, not a chatbot. A person, dedicated to you.",
  },
  {
    title: "We Get to Know You",
    text: "Your consultant calls you personally to understand your target roles, preferred locations, salary expectations, and everything else that makes a job actually right for you.",
  },
  {
    title: "We Strengthen Your Profile",
    text: "Before anything goes out, we sharpen your resume and profile so you're genuinely competitive for the roles you're aiming for.",
  },
  {
    title: "You Study, We Search",
    text: "You focus on interview prep and skill-building. We take over the tedious part — searching and applying to jobs for you, every single day.",
  },
  {
    title: "We Deliver Interviews",
    text: "Through direct referrals or by getting you shortlisted, we work your case until a real interview is in hand — not just another application number.",
  },
  {
    title: "100% Money-Back Guarantee",
    text: "If we don't deliver on our promise, you get a full refund. No arguments, no fine print.",
    highlight: true,
  },
];

const leftColumnCards = [
  {
    type: "image",
    src: why1,
    label: "1:1 Career Mentorship",
    tag: "Dedicated",
  },
  {
    type: "dark",
    eyebrow: "Zero Forms",
    stat: "100%",
    title: "We Apply For You",
    description:
      "Never fill another repetitive application form. Your consultant searches and applies every single day.",
  },
  {
    type: "image",
    src: why3,
    label: "Resume & Profile Polish",
    tag: "Stand Out",
  },
  {
    type: "blue",
    eyebrow: "Risk-Free",
    stat: "100%",
    title: "Money-Back Promise",
    description:
      "If we don't deliver real interview calls on our promise, you get a full refund — no fine print.",
  },
];

const rightColumnCards = [
  {
    type: "blue",
    eyebrow: "Direct Access",
    stat: "500+",
    title: "Global Placements",
    description:
      "Direct referrals and verified employer shortlists across top international markets.",
  },
  {
    type: "image",
    src: why2,
    label: "Interview Call In Hand",
    tag: "Fast-Track",
  },
  {
    type: "dark",
    eyebrow: "Personal Guidance",
    stat: "1:1",
    title: "Dedicated Consultant",
    description:
      "One real career specialist working exclusively on your case from profile polish to offer letter.",
  },
  {
    type: "image",
    src: why4,
    label: "Every Skill Celebrated",
    tag: "Global",
  },
];

const LeftRibbonBackdrop = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-y-0 left-0 z-0 w-[62%] overflow-hidden opacity-15"
  >
    <svg
      viewBox="0 0 900 820"
      fill="none"
      preserveAspectRatio="xMinYMid slice"
      className="h-full w-full"
    >
      <path
        d="M -380 860
           C -160 720, 140 560, 220 390
           C 300 220, 160 110, 75 210
           C -10 310, 95 495, 295 520
           C 495 545, 620 400, 760 310"
        stroke="#0A84FF"
        strokeWidth="32"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const ArrowUpRight = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);

const SparkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2 14.8 9.2 22 12 14.8 14.8 12 22 9.2 14.8 2 12 9.2 9.2Z" />
  </svg>
);

const CheckIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const HowItWorksPanel = ({ open, onClose }) => (
  <AnimatePresence>
    {open && (
      <>
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
          className="fixed inset-0 z-60 bg-black/50 backdrop-blur-sm"
        />

        <motion.div
          key="panel"
          initial={{ x: "-100%" }}
          animate={{ x: 0 }}
          exit={{ x: "-100%" }}
          transition={{ duration: 0.5, ease }}
          className="fixed inset-y-0 left-0 z-70 w-full overflow-y-auto text-white shadow-2xl sm:w-[88%] md:w-[65%] lg:w-1/2"
          style={{ backgroundColor: BRAND_BLUE }}
        >
          <div className="relative h-44 w-full overflow-hidden sm:h-56">
            <Image
              src={premiumImg}
              alt="JobsAbroad Premium"
              fill
              className="object-cover"
              priority
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, rgba(10,132,255,0.15), ${BRAND_BLUE})`,
              }}
            />
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 backdrop-blur-md transition-colors hover:bg-white/25 sm:top-6 sm:right-6"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M2 2L14 14M14 2L2 14"
                  stroke="white"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div className="relative -mt-6 px-6 pb-10 sm:px-10 sm:pb-14">
            <span className="mb-4 inline-block rounded-full bg-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white sm:text-xs">
              How Premium Works
            </span>
            <h2 className="font-[family-name:var(--font-serif)] mb-3 text-2xl font-normal leading-tight sm:text-3xl md:text-4xl">
              We Handle The Job Hunt. <br className="hidden sm:block" />
              You Just Show Up.
            </h2>
            <p className="mb-9 max-w-md text-sm text-white/80 sm:text-base">
              Here&apos;s exactly what happens once you hand your job search
              over to us.
            </p>

            <ol className="space-y-7 sm:space-y-8">
              {steps.map((step, i) => (
                <motion.li
                  key={step.title}
                  initial={{ x: -16 }}
                  animate={open ? { x: 0 } : {}}
                  transition={{
                    duration: 0.45,
                    delay: 0.15 + i * 0.06,
                    ease,
                  }}
                  className={`flex gap-4 sm:gap-5 ${step.highlight
                    ? "-mx-1 rounded-2xl border border-white/25 bg-white/15 p-4 sm:p-5"
                    : ""
                    }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold sm:h-10 sm:w-10 ${step.highlight ? "bg-[#F5F5EF]" : "bg-white/15"
                      }`}
                    style={step.highlight ? { color: BRAND_BLUE } : undefined}
                  >
                    {step.highlight ? "✓" : `0${i + 1}`}
                  </span>
                  <div>
                    <p className="mb-1 text-sm font-bold sm:text-base">
                      {step.title}
                    </p>
                    <p className="text-xs leading-relaxed text-white/80 sm:text-sm">
                      {step.text}
                    </p>
                  </div>
                </motion.li>
              ))}
            </ol>

            <button
              onClick={onClose}
              className="mt-10 w-full cursor-pointer rounded-full bg-[#F5F5EF] px-8 py-3.5 text-sm font-bold transition-colors hover:bg-black hover:text-[#F5F5EF] sm:w-auto"
              style={{ color: BRAND_BLUE }}
            >
              Got It — Let&apos;s Start
            </button>
          </div>
        </motion.div>
      </>
    )}
  </AnimatePresence>
);

function GalleryCard({ item, onOpenDetails, compact = false }) {
  if (item.type === "dark") {
    return (
      <div className={`flex aspect-[4/4.6] w-full shrink-0 flex-col justify-between border border-black bg-[#111111] text-[#F5F5EF] ${compact ? "rounded-[20px] p-3.5" : "rounded-[26px] p-5"}`}>
        <div className="flex items-center justify-between">
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-[#F5F5EF]">
            {item.eyebrow}
          </span>
          <button
            type="button"
            onClick={onOpenDetails}
            aria-label={item.title}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-[#F5F5EF] transition-colors hover:bg-[#0A84FF]"
          >
            <ArrowUpRight />
          </button>
        </div>

        <div>
          <p className={`font-[family-name:var(--font-serif)] text-[#0A84FF] ${compact ? "text-3xl" : "text-4xl xl:text-5xl"}`}>
            {item.stat}
          </p>
          <p className={`mt-2 font-[family-name:var(--font-serif)] leading-snug text-[#F5F5EF] ${compact ? "text-base" : "text-xl"}`}>
            {item.title}
          </p>
          <p className={`mt-1.5 leading-relaxed text-[#F5F5EF]/80 ${compact ? "text-[11px] leading-snug" : "text-xs"}`}>
            {item.description}
          </p>
        </div>
      </div>
    );
  }

  if (item.type === "blue") {
    return (
      <div className={`flex aspect-[4/4.6] w-full shrink-0 flex-col justify-between bg-[#0A84FF] text-white ${compact ? "rounded-[20px] p-3.5" : "rounded-[26px] p-5"}`}>
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-medium text-white">
            {item.eyebrow}
          </span>
          <button
            type="button"
            onClick={onOpenDetails}
            aria-label={item.title}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F5F5EF] text-black transition-colors hover:bg-black hover:text-[#F5F5EF]"
          >
            <ArrowUpRight />
          </button>
        </div>

        <div>
          <p className={`font-[family-name:var(--font-serif)] text-[#F5F5EF] ${compact ? "text-3xl" : "text-4xl xl:text-5xl"}`}>
            {item.stat}
          </p>
          <p className={`mt-2 font-[family-name:var(--font-serif)] leading-snug text-white ${compact ? "text-base" : "text-xl"}`}>
            {item.title}
          </p>
          <p className={`mt-1.5 leading-relaxed text-white/95 ${compact ? "text-[11px] leading-snug" : "text-xs"}`}>
            {item.description}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative aspect-[4/4.6] w-full shrink-0 overflow-hidden rounded-[26px] border border-black/15 bg-white">
      <Image
        src={item.src}
        alt={item.label}
        fill
        sizes="280px"
        className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <span className="rounded-full border border-black/10 bg-[#F5F5EF]/95 px-2.5 py-1 text-[11px] font-medium text-black">
          {item.tag}
        </span>
        <button
          type="button"
          onClick={onOpenDetails}
          aria-label={item.label}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-[#F5F5EF]/95 text-black transition-colors hover:bg-[#0A84FF] hover:text-white"
        >
          <ArrowUpRight />
        </button>
      </div>
      <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between">
        <span className={`rounded-full border border-black/10 bg-[#F5F5EF]/95 font-medium text-black ${compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"}`}>
          {item.label}
        </span>
      </div>
    </div>
  );
}

const WhyJobsAbroad = () => {
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const loopedLeftColumn = [...leftColumnCards, ...leftColumnCards];
  const loopedRightColumn = [...rightColumnCards, ...rightColumnCards];

  const mixedCards = [
    leftColumnCards[0],
    rightColumnCards[0],
    rightColumnCards[1],
    leftColumnCards[1],
    leftColumnCards[2],
    rightColumnCards[2],
    rightColumnCards[3],
    leftColumnCards[3],
  ];
  const loopedAllCards = [...mixedCards, ...mixedCards];

  return (
    <section
      id="why-us"
      className="relative w-full overflow-x-clip bg-[#F5F5EF] text-black"
    >
      <style jsx global>{`
        @keyframes whyMarqueeUp {
          0% {
            transform: translate3d(0, 0%, 0);
          }
          100% {
            transform: translate3d(0, -50%, 0);
          }
        }
        @keyframes whyMarqueeDown {
          0% {
            transform: translate3d(0, -50%, 0);
          }
          100% {
            transform: translate3d(0, 0%, 0);
          }
        }
        .why-loop-up {
          animation: whyMarqueeUp 28s linear infinite;
        }
        .why-loop-down {
          animation: whyMarqueeDown 32s linear infinite;
        }
        .why-gallery-wrap:hover .why-loop-up,
        .why-gallery-wrap:hover .why-loop-down {
          animation-play-state: paused;
        }

        @keyframes whyMarqueeLeft {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        @keyframes whyMarqueeRight {
          0% {
            transform: translate3d(-50%, 0, 0);
          }
          100% {
            transform: translate3d(0, 0, 0);
          }
        }
        .why-loop-left {
          animation: whyMarqueeLeft 40s linear infinite;
        }
        .why-loop-right {
          animation: whyMarqueeRight 46s linear infinite;
        }
        .why-gallery-h:hover .why-loop-left,
        .why-gallery-h:hover .why-loop-right {
          animation-play-state: paused;
        }
      `}</style>

      <div className="relative hidden min-h-[calc(100svh-72px)] w-full items-center py-12 lg:flex">
        <LeftRibbonBackdrop />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] items-center gap-12 px-10">
          <div className="flex flex-col justify-center">
            <motion.div
              initial={{ x: -32 }}
              whileInView={{ x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.65, ease }}
              className="mb-4 flex items-center gap-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A84FF] text-white">
                <SparkIcon />
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-black/15 bg-white text-[#0A84FF]">
                <CheckIcon />
              </span>
              <span className="rounded-full border border-black/15 bg-white px-3.5 py-1 text-xs font-semibold tracking-wider text-black uppercase">
                Why JobsAbroad
              </span>
            </motion.div>

            <motion.h2
              initial={{ x: -48 }}
              whileInView={{ x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.08, ease }}
              className="mb-3 font-[family-name:var(--font-serif)] text-[clamp(2.4rem,3.9vw,3.6rem)] font-normal leading-[1.08] tracking-tight text-black"
            >
              <span className="block">Stop Struggling.</span>
              <span className="block text-[#0A84FF]">Start Working.</span>
            </motion.h2>

            <motion.div
              initial={{ y: 28 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.16, ease }}
              className="mt-5 space-y-4"
            >
              <div>
                <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-widest text-black uppercase">
                  <span className="h-0.5 w-6 bg-black" /> THE OLD WAY
                </h3>
                <ul className="space-y-2">
                  {oldWay.map((item, i) => (
                    <li key={item.label} className="flex gap-3 text-[13.5px]">
                      <span className="mt-0.5 shrink-0 text-xs font-bold text-black">
                        0{i + 1}
                      </span>
                      <p className="leading-snug text-black">
                        <span className="font-semibold text-black">
                          {item.label}
                        </span>{" "}
                        {item.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-black/15 pt-4">
                <h3
                  className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase"
                  style={{ color: BRAND_BLUE }}
                >
                  <span
                    className="h-0.5 w-6"
                    style={{ backgroundColor: BRAND_BLUE }}
                  />{" "}
                  THE JOBSABROAD WAY
                </h3>
                <ul className="space-y-2">
                  {newWay.map((item, i) => (
                    <li key={item.label} className="flex gap-3 text-[13.5px]">
                      <span
                        className="mt-0.5 shrink-0 text-xs font-bold"
                        style={{ color: BRAND_BLUE }}
                      >
                        0{i + 1}
                      </span>
                      <p className="leading-snug text-black">
                        <span className="font-semibold text-black">
                          {item.label}
                        </span>{" "}
                        {item.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>

            <motion.div
              initial={{ y: 24 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.24, ease }}
              className="mt-6 flex items-center gap-3"
            >
              <button
                type="button"
                onClick={() => setHowItWorksOpen(true)}
                className="cursor-pointer rounded-full bg-[#0A84FF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-black"
              >
                See How It Works
              </button>
              <Link
                href="/login"
                className="rounded-full border border-black/20 bg-white px-6 py-3 text-sm font-medium text-black transition-colors hover:border-black hover:bg-black hover:text-[#F5F5EF]"
              >
                Get Your Consultant
              </Link>
            </motion.div>
          </div>

          <motion.div
            initial={{ x: 48, scale: 0.96 }}
            whileInView={{ x: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.75, delay: 0.12, ease }}
            className="why-gallery-wrap relative z-10 h-[82vh] max-h-[760px] overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 z-20 h-16 bg-gradient-to-b from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 h-16 bg-gradient-to-t from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent"
            />

            <div className="grid h-full grid-cols-2 gap-4">
              <div className="overflow-hidden">
                <div className="why-loop-up flex flex-col gap-4 pb-4">
                  {loopedLeftColumn.map((item, i) => (
                    <GalleryCard
                      key={`left-${i}`}
                      item={item}
                      onOpenDetails={() => setHowItWorksOpen(true)}
                    />
                  ))}
                </div>
              </div>

              <div className="overflow-hidden">
                <div className="why-loop-down flex flex-col gap-4 pb-4">
                  {loopedRightColumn.map((item, i) => (
                    <GalleryCard
                      key={`right-${i}`}
                      item={item}
                      onOpenDetails={() => setHowItWorksOpen(true)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="lg:hidden">
        <div className="mx-auto max-w-6xl min-[750px]:grid min-[750px]:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)] min-[780px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] min-[750px]:items-center min-[750px]:gap-5 min-[750px]:px-5 min-[750px]:py-12">
          {/* Text, smaller */}
          <div className="mx-auto max-w-3xl px-5 pt-12 sm:px-8 md:px-10 min-[750px]:mx-0 min-[750px]:max-w-none min-[750px]:p-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-3 py-1 text-[11px] font-bold tracking-wider text-black uppercase">
              <span className="h-2 w-2 rounded-full bg-[#0A84FF]" />
              Why JobsAbroad
            </span>

            <h2 className="mt-3 mb-2 font-[family-name:var(--font-serif)] text-[clamp(1.5rem,4.4vw,2.5rem)] leading-tight text-black">
              <span className="block whitespace-nowrap">Stop Struggling.</span>
              <span className="block whitespace-nowrap text-[#0A84FF]">
                Start Working.
              </span>
            </h2>

            <div className="mt-4 space-y-3">
              <div className="rounded-2xl border border-black/15 bg-white/85 p-4">
                <h3 className="text-[11px] font-bold tracking-widest text-black uppercase">
                  THE OLD WAY
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {oldWay.map((item, i) => (
                    <li key={item.label} className="flex gap-2.5 text-[13px] leading-snug">
                      <span className="mt-0.5 shrink-0 text-[11px] font-bold text-black">
                        0{i + 1}
                      </span>
                      <p className="text-black">
                        <span className="font-bold">{item.label}</span> {item.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#0A84FF]/30 bg-white p-4">
                <h3
                  className="text-[11px] font-bold tracking-widest uppercase"
                  style={{ color: BRAND_BLUE }}
                >
                  THE JOBSABROAD WAY
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {newWay.map((item, i) => (
                    <li key={item.label} className="flex gap-2.5 text-[13px] leading-snug">
                      <span
                        className="mt-0.5 shrink-0 text-[11px] font-bold"
                        style={{ color: BRAND_BLUE }}
                      >
                        0{i + 1}
                      </span>
                      <p className="text-black">
                        <span className="font-bold">{item.label}</span> {item.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-5 flex flex-nowrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHowItWorksOpen(true)}
                className="cursor-pointer rounded-full bg-[#0A84FF] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-black"
              >
                See How It Works
              </button>
              <Link
                href="/login"
                className="rounded-full border border-black/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-black transition-colors hover:bg-black hover:text-[#F5F5EF]"
              >
                Get Your Consultant
              </Link>
            </div>
          </div>

          {/* Horizontal gallery: cards keep one fixed size at every width */}
          <div className="why-gallery-h relative mt-8 pb-12 min-[750px]:hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-10 bg-gradient-to-r from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent sm:w-16"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-0 z-20 w-10 bg-gradient-to-l from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent sm:w-16"
            />

            <div className="space-y-4 overflow-hidden">
              <div className="why-loop-left flex w-max gap-4 pr-4">
                {loopedLeftColumn.map((item, i) => (
                  <div key={`hl-${i}`} className="w-[260px] shrink-0 sm:w-[280px]">
                    <GalleryCard item={item} onOpenDetails={() => setHowItWorksOpen(true)} />
                  </div>
                ))}
              </div>

              <div className="why-loop-right flex w-max gap-4 pr-4">
                {loopedRightColumn.map((item, i) => (
                  <div key={`hr-${i}`} className="w-[260px] shrink-0 sm:w-[280px]">
                    <GalleryCard item={item} onOpenDetails={() => setHowItWorksOpen(true)} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 750px and up: vertical gallery on the right of the text */}
          <div className="why-gallery-wrap relative hidden h-[560px] overflow-hidden min-[750px]:block min-[780px]:h-[600px]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 z-20 h-12 bg-gradient-to-b from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 h-12 bg-gradient-to-t from-[#F5F5EF] via-[#F5F5EF]/80 to-transparent"
            />
            <div
              className="why-loop-up flex flex-col gap-4 pb-4 min-[780px]:hidden"
              style={{ animationDuration: "56s" }}
            >
              {loopedAllCards.map((item, i) => (
                <GalleryCard
                  key={`v-${i}`}
                  item={item}
                  onOpenDetails={() => setHowItWorksOpen(true)}
                />
              ))}
            </div>

            {/* 780px and up: two columns moving in opposite directions */}
            <div className="hidden h-full grid-cols-2 gap-3 min-[780px]:grid">
              <div className="overflow-hidden">
                <div className="why-loop-up flex flex-col gap-3 pb-3">
                  {loopedLeftColumn.map((item, i) => (
                    <GalleryCard
                      key={`vl-${i}`}
                      item={item}
                      compact
                      onOpenDetails={() => setHowItWorksOpen(true)}
                    />
                  ))}
                </div>
              </div>
              <div className="overflow-hidden">
                <div className="why-loop-down flex flex-col gap-3 pb-3">
                  {loopedRightColumn.map((item, i) => (
                    <GalleryCard
                      key={`vr-${i}`}
                      item={item}
                      compact
                      onOpenDetails={() => setHowItWorksOpen(true)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <HowItWorksPanel
        open={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
      />
    </section>
  );
};

export default WhyJobsAbroad;