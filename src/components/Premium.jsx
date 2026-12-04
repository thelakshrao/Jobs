"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";

const BRAND_BLUE = "#0A84FF";

const cards = [
  {
    n: "01",
    theme: "dark",
    eyebrow: "Premium Service",
    title: "Elite Appearance",
    text: "We professionally design your resume and profile to stand out in international markets.",
    cta: true,
  },
  {
    n: "02",
    theme: "blue",
    eyebrow: "Direct Shortlists",
    title: "Guaranteed Interviews",
    text: "We ensure 3 to 4 verified international companies shortlist you for your dream role.",
  },
  {
    n: "03",
    theme: "dark",
    eyebrow: "1:1 Specialist",
    title: "Dedicated Consultant",
    text: "A real career expert handles daily applications and referrals while you prepare for interviews.",
  },
  {
    n: "04",
    theme: "blue",
    eyebrow: "Zero Risk",
    title: "Full Refund Policy",
    text: "No interviews? No problem. We provide a 100% full refund with zero fine print.",
  },
];

/* Card size steps down on smaller screens, but the animation stays the same */
const CARD_SIZE =
  "h-[300px] w-[250px] min-[400px]:h-[330px] min-[400px]:w-[280px] min-[500px]:h-[360px] min-[500px]:w-[310px] min-[800px]:h-[390px] min-[800px]:w-[340px]";

/* ---------- ribbons ---------- */

const TWO_CURL_PATH = `M -90 650
  C 70 520, 210 350, 175 205
  C 145 95, 45 155, 115 305
  C 195 475, 430 545, 650 445
  C 870 345, 1085 555, 1280 505
  C 1435 465, 1415 155, 1285 175
  C 1165 195, 1245 445, 1520 555`;

/* one curl; both ends run past the left and right edges */
const ONE_CURL_PATH = `M -120 560
  C 20 500, 150 380, 170 250
  C 190 130, 90 120, 100 230
  C 110 330, 260 470, 400 440
  C 500 418, 560 380, 640 340`;

/* The clipping box stays still. Only the inner layer fades and scales, and it
   never scales below 1, so the ribbon always reaches both screen edges.
   1024px and up: two curls, fills the screen
   500-1023px:    two curls, fitted whole
   below 500px:   one curl */
const RibbonBackdrop = ({ opacity, scale }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
  >
    <motion.div
      style={{ opacity, scale }}
      className="flex h-full w-full items-center justify-center"
    >
      <svg
        viewBox="0 0 1440 760"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="hidden h-full w-full min-[1024px]:block"
      >
        <path
          d={TWO_CURL_PATH}
          stroke={BRAND_BLUE}
          strokeWidth="36"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <svg
        viewBox="0 0 1440 760"
        fill="none"
        preserveAspectRatio="xMidYMid meet"
        className="hidden h-full w-full min-[500px]:block min-[1024px]:hidden"
      >
        <path
          d={TWO_CURL_PATH}
          stroke={BRAND_BLUE}
          strokeWidth="56"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <svg
        viewBox="0 0 500 700"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full min-[500px]:hidden"
      >
        <path
          d={ONE_CURL_PATH}
          stroke={BRAND_BLUE}
          strokeWidth="26"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  </div>
);

const ArrowUpRight = () => (
  <svg
    width="15"
    height="15"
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

function FanCardBody({ card }) {
  const isDark = card.theme === "dark";

  return (
    <div
      className={`flex h-full w-full flex-col justify-between rounded-[26px] p-5 min-[500px]:rounded-[32px] min-[500px]:p-7 min-[800px]:p-8 ${isDark
          ? "border border-black bg-[#111111] text-[#F5F5EF]"
          : "border border-[#0A84FF] bg-[#0A84FF] text-white"
        }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`rounded-full px-3 py-1 text-[10px] font-semibold tracking-wider uppercase min-[500px]:px-3.5 min-[500px]:text-xs ${isDark
              ? "border border-white/15 bg-white/10 text-[#F5F5EF]"
              : "bg-white/20 text-white"
            }`}
        >
          {card.eyebrow}
        </span>

        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold min-[500px]:h-9 min-[500px]:w-9 ${isDark ? "bg-[#0A84FF] text-white" : "bg-[#F5F5EF] text-black"
            }`}
        >
          {card.n}
        </span>
      </div>

      <div>
        <h3
          className={`font-[family-name:var(--font-serif)] text-xl leading-tight min-[500px]:text-2xl min-[800px]:text-3xl ${isDark ? "text-[#F5F5EF]" : "text-white"
            }`}
        >
          {card.title}
        </h3>
        <p
          className={`mt-2 text-[12.5px] leading-snug min-[500px]:mt-3 min-[500px]:text-sm min-[500px]:leading-relaxed min-[800px]:text-[15px] ${isDark ? "text-[#F5F5EF]/80" : "text-white/90"
            }`}
        >
          {card.text}
        </p>
      </div>

      <div className="flex items-center justify-between pt-1 min-[500px]:pt-2">
        {card.cta ? (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-[#0A84FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F5F5EF] hover:text-black min-[500px]:px-5 min-[500px]:py-2.5 min-[800px]:text-sm"
          >
            Get Premium
            <ArrowUpRight />
          </Link>
        ) : (
          <Link
            href="/login"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold min-[800px]:text-sm ${isDark
                ? "text-[#0A84FF] hover:text-[#F5F5EF]"
                : "text-[#F5F5EF] hover:text-black"
              }`}
          >
            Unlock Now
            <ArrowUpRight />
          </Link>
        )}

        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full min-[500px]:h-9 min-[500px]:w-9 ${isDark ? "bg-white/10 text-[#F5F5EF]" : "bg-white/20 text-white"
            }`}
        >
          <SparkIcon />
        </span>
      </div>
    </div>
  );
}

function FanCardItem({ card, index, smoothP }) {
  const restAngles = [-14, -5, 5, 14];
  const restOffsetsX = [-26, -9, 9, 26];
  /* vertical travel is in vh so cards always start below and end above the
     screen, whatever its height */
  const restOffsetsY = ["0.9vh", "0.4vh", "0.4vh", "0.9vh"];

  const restRotate = restAngles[index];
  const restX = restOffsetsX[index];
  const restY = restOffsetsY[index];

  const riseStart = 0.02;
  const riseEnd = 0.16;
  const fanEnd = 0.3;

  const exitStarts = [0.34, 0.48, 0.62, 0.76];
  const exitEnds = [0.48, 0.62, 0.76, 0.9];

  const exitStart = exitStarts[index];
  const exitEnd = exitEnds[index];

  const y = useTransform(
    smoothP,
    index === 0
      ? [0, riseStart, riseEnd, fanEnd, exitStart, exitEnd]
      : [0, riseEnd, fanEnd, exitStart, exitEnd],
    index === 0
      ? ["100vh", "100vh", "0vh", restY, restY, "-100vh"]
      : ["0vh", "0vh", restY, restY, "-100vh"],
    { clamp: true }
  );

  const rotate = useTransform(
    smoothP,
    [0, riseEnd, fanEnd, exitStart, exitEnd],
    [0, 0, restRotate, restRotate, index % 2 === 0 ? -18 : 18],
    { clamp: true }
  );

  const x = useTransform(
    smoothP,
    [0, riseEnd, fanEnd, exitStart, exitEnd],
    [0, 0, restX, restX, index % 2 === 0 ? -42 : 42],
    { clamp: true }
  );

  const scale = useTransform(
    smoothP,
    [0, riseEnd, fanEnd, exitStart, exitEnd],
    [index === 0 ? 0.95 : 0.9, index === 0 ? 1 : 0.92, 1, 1, 0.94],
    { clamp: true }
  );

  const opacity = useTransform(
    smoothP,
    index === 0
      ? [0, riseStart, riseStart + 0.03, exitEnd - 0.03, exitEnd]
      : [0, riseEnd, riseEnd + 0.03, exitEnd - 0.03, exitEnd],
    [0, 0, 1, 1, 0],
    { clamp: true }
  );

  return (
    <motion.div
      style={{
        rotate,
        x,
        y,
        scale,
        opacity,
        zIndex: 40 - index,
      }}
      className={`absolute ${CARD_SIZE}`}
    >
      <FanCardBody card={card} />
    </motion.div>
  );
}

const Premium = () => {
  const track = useRef(null);

  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end end"],
  });

  const smoothP = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 26,
    restDelta: 0.001,
  });

  const ribbonOpacity = useTransform(
    smoothP,
    [0.0, 0.76, 0.94],
    [0.14, 0.28, 0.95],
    { clamp: true }
  );

  /* never below 1, so the ribbon always reaches both edges */
  const ribbonScale = useTransform(smoothP, [0.0, 0.94], [1.02, 1.07], {
    clamp: true,
  });

  const headlineScale = useTransform(
    smoothP,
    [0.0, 0.78, 0.95],
    [0.96, 0.98, 1.04],
    { clamp: true }
  );

  const headlineOpacity = useTransform(
    smoothP,
    [0.0, 0.2, 0.85],
    [0.75, 0.9, 1],
    { clamp: true }
  );

  /* teaser text (below 800px): fills the empty space, leaves as cards rise */
  const teaserOpacity = useTransform(smoothP, [0.0, 0.12], [1, 0], {
    clamp: true,
  });

  const subTextOpacity = useTransform(smoothP, [0.85, 0.96], [0, 1], {
    clamp: true,
  });

  const subTextY = useTransform(smoothP, [0.85, 0.96], [22, 0], {
    clamp: true,
  });

  const subTextPointer = useTransform(smoothP, (p) =>
    p > 0.9 ? "auto" : "none"
  );

  return (
    <section
      id="premium"
      className="relative w-full overflow-x-clip bg-[#F5F5EF] text-black"
    >
      <div ref={track} className="relative h-[360vh]">
        <div className="sticky top-16 flex h-[calc(100svh-64px)] w-full flex-col items-center justify-center overflow-hidden px-4 sm:px-8 md:top-[72px] md:h-[calc(100svh-72px)]">
          <RibbonBackdrop opacity={ribbonOpacity} scale={ribbonScale} />

          <motion.div
            style={{ scale: headlineScale, opacity: headlineOpacity }}
            className="pointer-events-none relative z-10 flex flex-col items-center text-center select-none"
          >
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-black/15 bg-white/90 px-3.5 py-1 text-[11px] font-bold tracking-widest text-[#0A84FF] uppercase min-[800px]:px-4 min-[800px]:py-1.5 min-[800px]:text-xs">
              <SparkIcon />
              Premium Service
            </span>

            <h2 className="font-[family-name:var(--font-serif)] text-[clamp(1.6rem,7vw,6.4rem)] font-normal leading-[0.98] tracking-tight text-black min-[1024px]:text-[clamp(3.2rem,6.8vw,6.4rem)]">
              UNLOCK YOUR
              <br />
              <span className="text-[#0A84FF]">GLOBAL POTENTIAL</span>
            </h2>
          </motion.div>

          {/* the teaser and the final text share the same spot */}
          <div className="relative z-20 mt-5 grid w-full place-items-center min-[800px]:mt-6">
            <motion.div
              style={{ opacity: teaserOpacity }}
              className="pointer-events-none col-start-1 row-start-1 flex flex-col items-center gap-1 text-center text-black min-[800px]:hidden"
            >
              <p className="text-[clamp(13px,3.7vw,18px)]">
                Your resume, rebuilt for global employers.
              </p>
              <p className="text-[clamp(12px,3.4vw,16px)]">
                A dedicated consultant, every day.
              </p>
              <p className="text-[clamp(11px,3vw,14px)] font-medium">
                Interview calls, guaranteed.
              </p>
            </motion.div>

            <motion.div
              style={{
                opacity: subTextOpacity,
                y: subTextY,
                pointerEvents: subTextPointer,
              }}
              className="col-start-1 row-start-1 flex flex-col items-center text-center"
            >
              <p className="max-w-xs rounded-2xl border border-black/10 bg-[#F5F5EF]/90 px-4 py-2 text-sm font-medium text-black min-[800px]:max-w-lg min-[800px]:rounded-full min-[800px]:px-6 min-[800px]:py-2.5 min-[800px]:text-base">
                Dedicated 1:1 career consultant, guaranteed interviews &amp;
                100% money-back protection.
              </p>
              <Link
                href="/login"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-[#F5F5EF] transition-colors hover:bg-[#0A84FF] min-[800px]:px-8 min-[800px]:py-3.5"
              >
                Start Your Premium Journey
                <ArrowUpRight />
              </Link>
            </motion.div>
          </div>

          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <div
              className={`pointer-events-auto relative flex items-center justify-center ${CARD_SIZE}`}
            >
              {cards.map((card, i) => (
                <FanCardItem
                  key={card.n}
                  card={card}
                  index={i}
                  smoothP={smoothP}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Premium;