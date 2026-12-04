"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useScroll,
  useTransform,
  useSpring,
  useInView,
} from "framer-motion";
import emailjs from "@emailjs/browser";
import avWorker from "@/images/avatar-worker.png";
import avDoctor from "@/images/avatar-doctor.png";
import avEngineer from "@/images/avatar-engineer.png";
import avIt from "@/images/avatar-it.png";
import avTalk from "@/images/avatar-talk.png";

const EMAILJS_SERVICE_ID = "service_3giimhf";
const EMAILJS_QUICKAPPLY_TEMPLATE_ID = "template_chbn6wi";
const EMAILJS_PUBLIC_KEY = "UHzBWCtmnhUoZASXL";

const ease = [0.22, 1, 0.36, 1];

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const seg = (p, a, b) => clamp01((p - a) / (b - a));

/* ---------- ribbons ---------- */

const TWO_CURL_PATH = `M -60 660
  C 80 540, 210 360, 175 215
  C 145 105, 45 165, 115 315
  C 195 485, 430 555, 650 455
  C 870 355, 1085 565, 1280 515
  C 1435 475, 1415 165, 1285 185
  C 1165 205, 1245 455, 1510 565`;

/* 700px and up: two curls.
   1024px and up the ribbon fills the section; between 700 and 1023 it is
   fitted whole so both curls stay visible. */
const RibbonBackdrop = ({ opacity, scale }) => (
  <motion.div
    aria-hidden="true"
    style={{ opacity, scale }}
    className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
  >
    <svg
      viewBox="0 0 1440 760"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className="hidden h-full w-full min-[1024px]:block"
    >
      <path
        d={TWO_CURL_PATH}
        stroke="#0A84FF"
        strokeWidth="36"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <svg
      viewBox="0 0 1440 760"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full min-[1024px]:hidden"
    >
      <path
        d={TWO_CURL_PATH}
        stroke="#0A84FF"
        strokeWidth="50"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </motion.div>
);

/* Below 700px: same ribbon, one curl, portrait-friendly */
const SingleRibbon = ({ opacity, scale }) => (
  <motion.div
    aria-hidden="true"
    style={{ opacity, scale }}
    className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
  >
    <svg
      viewBox="0 0 500 700"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
    >
      <path
        d="M 20 560
           C 120 470, 210 330, 188 205
           C 168 110, 90 150, 138 270
           C 195 410, 390 470, 580 400"
        stroke="#0A84FF"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </motion.div>
);

const CardRibbon = ({ color, opacity }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1200 320"
    fill="none"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 h-full w-full"
    style={{ opacity }}
  >
    <path
      d="M -40 270
         C 90 210, 165 95, 130 45
         C 100 5, 45 55, 95 140
         C 165 255, 360 270, 560 185
         C 760 100, 930 250, 1085 215
         C 1190 190, 1175 45, 1085 65
         C 1000 85, 1065 225, 1250 275"
      stroke={color}
      strokeWidth="28"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- icons ---------- */
const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};
const Briefcase = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
  </svg>
);
const Globe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
  </svg>
);
const Plane = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...stroke}>
    <path d="M21 3 3 10l7 3 3 7 8-17Z" />
  </svg>
);
const Sparkle = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z" />
  </svg>
);
const Plus = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} strokeWidth={2.4}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const IconCircle = ({ children, className = "h-8 w-8" }) => (
  <span
    className={`flex shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white ${className}`}
  >
    {children}
  </span>
);

/* ---------- content blocks ---------- */

/* full size on phones, smaller in the 700-1023 range, full size again at 1024+ */
const ICON_SM =
  "h-8 w-8 min-[700px]:h-6 min-[700px]:w-6 lg:h-8 lg:w-8";

const InfoBlock = ({ center = false }) => (
  <div className={center ? "text-center" : "text-left"}>
    <div
      className={`mb-1.5 flex gap-1.5 min-[700px]:mb-1 lg:mb-1.5 ${center ? "justify-center" : ""
        }`}
    >
      <IconCircle className={ICON_SM}><Briefcase /></IconCircle>
      <IconCircle className={ICON_SM}><Globe /></IconCircle>
      <IconCircle className={ICON_SM}><Plane /></IconCircle>
    </div>
    <p className="text-[12.5px] leading-snug text-black/75 min-[550px]:text-[14px] min-[700px]:text-[clamp(10px,1.45vw,13px)] lg:text-[clamp(11.5px,1.05vw,14px)]">
      <strong className="font-semibold text-black">
        Just graduated? Start here.
      </strong>{" "}
      No experience needed. We match freshers with verified employers and
      fast-track your first job.
    </p>
  </div>
);

const TalkPill = () => (
  <div className="flex items-center justify-end gap-1.5 lg:gap-2">
    <span className="whitespace-nowrap rounded-full bg-[#DCE8FB] px-2.5 py-1 text-[clamp(9.5px,1.4vw,13px)] font-medium text-black/85 lg:px-3 lg:py-1.5 lg:text-[clamp(11px,1.05vw,14px)]">
      Every Talent Welcome
    </span>
    <IconCircle className="h-6 w-6 lg:h-8 lg:w-8">
      <Sparkle />
    </IconCircle>
  </div>
);

const TalentCard = () => (
  <div className="flex items-center gap-2.5 rounded-2xl border border-black/15 bg-white/90 p-2.5 text-left min-[700px]:gap-2 min-[700px]:p-2 lg:gap-2.5 lg:p-2.5">
    <IconCircle className="h-9 w-9 min-[700px]:h-7 min-[700px]:w-7 lg:h-9 lg:w-9">
      <Globe />
    </IconCircle>
    <p className="text-[12px] leading-snug text-black/80 min-[550px]:text-[14px] min-[700px]:text-[clamp(9.5px,1.35vw,12px)] lg:text-[clamp(11px,1vw,13px)]">
      From chefs to engineers, every skill finds a role here and abroad.
    </p>
  </div>
);

const AvatarRow = ({
  center = false,
  size = "h-11 w-11",
}) => (
  <div className={`flex items-center ${center ? "justify-center" : ""}`}>
    {[avWorker, avDoctor, avEngineer, avIt].map((img, i) => (
      <span
        key={i}
        className={`relative shrink-0 overflow-hidden rounded-full border-2 border-black bg-[#F5F5EF] ${size} ${i ? "-ml-3" : ""
          }`}
      >
        <Image src={img} alt="" fill sizes="48px" className="object-cover" />
      </span>
    ))}
    <Link
      href="/login"
      aria-label="Join Jobs Abroad"
      className={`relative -ml-3 flex shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white transition-colors hover:bg-black ${size}`}
    >
      <Plus />
    </Link>
  </div>
);

function NotifyForm() {
  const [form, setForm] = useState({ name: "", phone: "" });
  const [status, setStatus] = useState("idle");

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_QUICKAPPLY_TEMPLATE_ID,
        { from_name: form.name, phone: form.phone },
        EMAILJS_PUBLIC_KEY,
      );
      setStatus("success");
      setForm({ name: "", phone: "" });
      setTimeout(() => setStatus("idle"), 4000);
    } catch (err) {
      console.error("EmailJS quick-apply error:", err);
      setStatus("error");
    }
  };

  return (
    <div className="flex h-full w-full flex-col justify-between rounded-2xl border border-black/15 bg-white/85 p-3.5 text-left sm:p-4 lg:rounded-3xl lg:p-6">
      <div>
        <p className="font-[family-name:var(--font-serif)] text-lg text-black sm:text-xl lg:text-2xl">
          Get Hired Fast
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-black/65 sm:text-xs lg:mt-1 lg:text-sm">
          Leave your number. We’ll call you with the right openings.
        </p>
      </div>

      <div className="mt-2 space-y-1.5 lg:mt-3 lg:space-y-2">
        <input
          type="text"
          name="name"
          placeholder="Your name"
          value={form.name}
          onChange={onChange}
          className="w-full rounded-full border border-black/15 bg-[#F5F5EF] px-4 py-2 text-sm outline-none placeholder:text-black/40 focus:border-black lg:py-2.5"
        />
        <div className="flex items-center gap-2 rounded-full border border-black/15 bg-[#F5F5EF] py-1 pl-4 pr-1 focus-within:border-black lg:py-1.5 lg:pr-1.5">
          <input
            type="tel"
            name="phone"
            placeholder="Phone number"
            value={form.phone}
            onChange={onChange}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/40"
          />
          <button
            type="button"
            onClick={submit}
            disabled={status === "sending"}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-black px-3.5 py-1.5 text-sm font-medium text-[#F5F5EF] transition-colors hover:bg-[#0A84FF] disabled:cursor-not-allowed disabled:opacity-60 lg:px-4 lg:py-2"
          >
            {status === "sending" ? "Sending…" : "Notify Us"}
          </button>
        </div>
      </div>

      {status !== "idle" && (
        <p aria-live="polite" className="mt-1.5 text-xs">
          {status === "success" && (
            <span className="text-green-700">Got it! We’ll reach out shortly.</span>
          )}
          {status === "error" && (
            <span className="text-red-600">
              Please fill in your name and phone number.
            </span>
          )}
        </p>
      )}
    </div>
  );
}

const Reveal = ({ inView, delay, children }) => (
  <motion.span
    className="inline-block"
    initial={{ x: -60, opacity: 0 }}
    animate={inView ? { x: 0, opacity: 1 } : {}}
    transition={{ duration: 0.75, ease, delay }}
  >
    {children}
  </motion.span>
);

/* =====================================================
   HORIZONTAL SCENE (700px and up)
   700-1023: same animation, smaller blocks
   1024+:    full size
   ===================================================== */

const line =
  "whitespace-nowrap font-[family-name:var(--font-serif)] text-[clamp(1.6rem,min(5.1vw,7vh),4.4rem)] leading-none tracking-tight text-black";
const row = "flex items-center justify-center";

/* rows start as tight as the line of text, then open up to the full row
   height while the side blocks appear */
const ROW_VARS = {
  "--row-start": "calc(clamp(1.6rem,min(5.1vw,7vh),4.4rem)*1.2)",
  "--row-end": "clamp(88px,11.5vh,108px)",
};

/* 1 when the screen is below 1024px, else 0 */
function useBelowLg() {
  const below = useMotionValue(0);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => below.set(mq.matches ? 1 : 0);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [below]);
  return below;
}

/* width (in vw) of an animated block: grows with scroll, and the final
   size depends on whether the screen is below 1024px */
function useBlockWidth(progress, below, bigVw, midVw) {
  return useTransform([progress, below], ([p, b]) => {
    return `${seg(p, 0.05, 0.85) * (b ? midVw : bigVw)}vw`;
  });
}

function DesktopScene() {
  const track = useRef(null);
  const stage = useRef(null);
  const inView = useInView(stage, { once: true, amount: 0.25 });
  const below = useBelowLg();
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end end"],
  });

  const smoothP = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  const w1 = useBlockWidth(smoothP, below, 25, 36);
  const wL = useBlockWidth(smoothP, below, 20, 24);
  const wM = useBlockWidth(smoothP, below, 23, 28);
  const w3 = useBlockWidth(smoothP, below, 20, 22);

  const wordGap = useTransform(smoothP, [0.05, 0.85], ["1.1rem", "0rem"], { clamp: true });
  const contentOpacity = useTransform(smoothP, [0.1, 0.72], [0, 1], { clamp: true });

  const rowH = useTransform(smoothP, (p) => {
    const t = seg(p, 0.03, 0.4);
    return `calc(${(1 - t).toFixed(4)} * var(--row-start) + ${t.toFixed(4)} * var(--row-end))`;
  });

  const ribbonOpacity = useTransform(smoothP, [0.05, 0.85], [0.95, 0.07], { clamp: true });
  const ribbonScale = useTransform(smoothP, [0.05, 0.85], [1, 1.03], { clamp: true });

  return (
    <div ref={track} className="relative hidden h-[240vh] min-[700px]:block">
      <div
        ref={stage}
        style={ROW_VARS}
        className="sticky top-16 flex h-[calc(100svh-64px)] flex-col justify-center overflow-hidden px-8 pt-6 md:top-[72px] md:h-[calc(100svh-72px)]"
      >
        <RibbonBackdrop opacity={ribbonOpacity} scale={ribbonScale} />

        <div className="relative z-10 flex w-full flex-col">
          <div className="flex flex-col gap-1">
            <motion.div style={{ height: rowH }} className={row}>
              <p className={line}>
                <Reveal inView={inView} delay={0}>Global careers,</Reveal>
              </p>
              <motion.div
                style={{ width: w1, opacity: contentOpacity }}
                className="overflow-hidden"
              >
                <div className="ml-4 w-[33vw] lg:ml-6 lg:w-[22vw] lg:max-w-[320px]">
                  <InfoBlock />
                </div>
              </motion.div>
            </motion.div>

            <motion.div style={{ height: rowH }} className={row}>
              <motion.div
                style={{ width: wL, opacity: contentOpacity }}
                className="overflow-hidden"
              >
                <div className="mr-3 w-[22vw] lg:mr-4 lg:w-[18vw] lg:max-w-[270px]">
                  <TalkPill />
                </div>
              </motion.div>

              <p className={line}>
                <Reveal inView={inView} delay={0.15}>built around</Reveal>
              </p>

              <motion.div
                style={{ width: wordGap }}
                aria-hidden="true"
                className="shrink-0"
              />

              <motion.div
                style={{ width: wM, opacity: contentOpacity }}
                className="overflow-hidden"
              >
                <div className="mx-2 w-[25vw] lg:mx-4 lg:w-[19vw] lg:max-w-[300px]">
                  <TalentCard />
                </div>
              </motion.div>

              <p className={line}>
                <Reveal inView={inView} delay={0.25}>real</Reveal>
              </p>
            </motion.div>

            <motion.div style={{ height: rowH }} className={row}>
              <p className={line}>
                <Reveal inView={inView} delay={0.35}>human potential.</Reveal>
              </p>
              <motion.div
                style={{ width: w3, opacity: contentOpacity }}
                className="overflow-hidden"
              >
                <div className="ml-4 w-[19vw] lg:ml-5 lg:w-[17vw] lg:max-w-[260px]">
                  <AvatarRow size="h-[clamp(2rem,4.4vw,3rem)] w-[clamp(2rem,4.4vw,3rem)] lg:h-[clamp(2.25rem,3.6vw,3rem)] lg:w-[clamp(2.25rem,3.6vw,3rem)]" />
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* fills the empty space at the start, then makes room for the cards */}
          <Slot progress={smoothP} range={[0.03, 0.22]} reverse pad="pt-5 pb-2">
            <Pyramid large />
          </Slot>

          <Slot progress={smoothP} range={[0.1, 0.85]} pad="pt-6">
            <div className="mx-auto grid h-[clamp(180px,30vh,240px)] w-full max-w-4xl grid-cols-2 gap-4 lg:gap-6">
              <div className="relative h-full w-full overflow-hidden rounded-3xl border-2 border-black bg-[#F5F5EF]">
                <Image
                  src={avTalk}
                  alt="A Jobs Abroad advisor guiding a job seeker"
                  fill
                  sizes="440px"
                  className="object-contain p-4"
                />
              </div>

              <div className="h-full w-full">
                <NotifyForm />
              </div>
            </div>
          </Slot>
        </div>
      </div>
    </div>
  );
}

/* =====================================================
   VERTICAL SCENE (below 700px)
   One curl, scroll reveal, everything fits one screen
   ===================================================== */

/* A slot has zero height at first and grows (or, reversed, shrinks) while
   the person scrolls. Because the headline lines sit between the slots,
   growing a slot is what pushes the lines down and reveals the content. */
function Slot({ progress, range, reverse = false, pad = "py-2", children }) {
  const inner = useRef(null);
  const natural = useMotionValue(0);

  useIsoLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => natural.set(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [natural]);

  const height = useTransform([progress, natural], ([p, h]) => {
    const t = seg(p, range[0], range[1]);
    return h * (reverse ? 1 - t : t);
  });

  const opacity = useTransform(progress, (p) => {
    const t = seg(p, range[0], range[1]);
    return reverse ? 1 - clamp01(t * 2.5) : clamp01((t - 0.35) / 0.65);
  });

  return (
    <motion.div style={{ height, opacity }} className="overflow-hidden">
      <div ref={inner} className={pad}>
        {children}
      </div>
    </motion.div>
  );
}

/* phones: as before. 550-699px: noticeably bigger headline */
const cLine =
  "text-center font-[family-name:var(--font-serif)] text-[clamp(1.5rem,min(7.4vw,4.6vh),3.4rem)] leading-[1.1] tracking-tight text-black min-[550px]:text-[clamp(2.2rem,min(8.6vw,5.8vh),3.6rem)]";

const CLine = ({ inView, delay, children }) => (
  <motion.p
    className={cLine}
    initial={{ opacity: 0, y: 22 }}
    animate={inView ? { opacity: 1, y: 0 } : {}}
    transition={{ duration: 0.7, ease, delay }}
  >
    {children}
  </motion.p>
);

/* Reversed pyramid: longest line first, shortest last. Always black. */
const Pyramid = ({ large = false }) => (
  <div className="flex flex-col items-center gap-1 text-center text-black">
    <p
      className={
        large ? "text-[clamp(15px,1.7vw,24px)]" : "text-[clamp(13px,3.6vw,19px)]"
      }
    >
      Verified jobs abroad, open to every skill.
    </p>
    <p
      className={
        large ? "text-[clamp(14px,1.5vw,21px)]" : "text-[clamp(12px,3.2vw,16px)]"
      }
    >
      From first job to dream career.
    </p>
    <p
      className={
        large
          ? "text-[clamp(13px,1.3vw,18px)] font-medium"
          : "text-[clamp(11px,2.8vw,14px)] font-medium"
      }
    >
      Start free.
    </p>
  </div>
);

function CompactScene() {
  const track = useRef(null);
  const stage = useRef(null);
  const inView = useInView(stage, { once: true, amount: 0.2 });
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end end"],
  });

  const p = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  /* the headline starts mid-screen, then settles near the top.
     The fixed gap under the navbar comes from the pt-* classes below. */
  const padTop = useTransform(p, [0.03, 0.5], ["26vh", "0vh"], { clamp: true });

  const ribbonOpacity = useTransform(p, [0.03, 0.7], [0.5, 0.1], { clamp: true });
  const ribbonScale = useTransform(p, [0.03, 0.7], [1, 1.04], { clamp: true });

  const bottomY = useTransform(p, [0.5, 0.85], [140, 0], { clamp: true });
  const bottomOpacity = useTransform(p, [0.55, 0.85], [0, 1], { clamp: true });

  return (
    <div ref={track} className="relative h-[320vh] min-[700px]:hidden">
      <div
        ref={stage}
        className="sticky top-16 flex h-[calc(100svh-64px)] flex-col overflow-hidden px-5 min-[550px]:px-8"
      >
        <SingleRibbon opacity={ribbonOpacity} scale={ribbonScale} />

        <motion.div
          style={{ paddingTop: padTop }}
          className="relative z-10 mx-auto flex w-full max-w-xl flex-none flex-col"
        >
          <div className="pt-5 min-[550px]:pt-10">
            <CLine inView={inView} delay={0}>Global careers,</CLine>

            <Slot progress={p} range={[0.12, 0.38]}>
              <div className="mx-auto max-w-sm">
                <InfoBlock center />
              </div>
            </Slot>

            <CLine inView={inView} delay={0.12}>built around real</CLine>

            <Slot progress={p} range={[0.3, 0.52]}>
              <div className="mx-auto max-w-sm">
                <TalentCard />
              </div>
            </Slot>

            <CLine inView={inView} delay={0.24}>human potential.</CLine>

            <Slot progress={p} range={[0.46, 0.66]}>
              <AvatarRow center />
            </Slot>

            <Slot progress={p} range={[0.03, 0.2]} reverse pad="pt-5 pb-2">
              <Pyramid />
            </Slot>
          </div>
        </motion.div>

        {/* sits right under the content, so there is no big empty gap */}
        <motion.div
          style={{ y: bottomY, opacity: bottomOpacity }}
          className="relative z-10 mx-auto mt-4 grid w-full max-w-3xl grid-cols-1 gap-3 pb-3 min-[500px]:grid-cols-2 min-[500px]:gap-4 min-[550px]:mt-6"
        >
          <div className="relative h-[15vh] min-h-[96px] overflow-hidden rounded-2xl border-2 border-black bg-[#F5F5EF] min-[500px]:h-auto min-[500px]:min-h-[170px]">
            <Image
              src={avTalk}
              alt="A Jobs Abroad advisor guiding a job seeker"
              fill
              sizes="(min-width: 500px) 45vw, 90vw"
              className="object-contain p-2"
            />
          </div>
          <NotifyForm />
        </motion.div>
      </div>
    </div>
  );
}

/* =====================================================
   PAGE SECTION
   ===================================================== */

export default function About() {
  return (
    <div className="w-full overflow-x-clip bg-[#F5F5EF]">
      <h2 className="sr-only">About Jobs Abroad</h2>

      <DesktopScene />
      <CompactScene />

      <div className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 pt-6 md:grid-cols-2 md:px-10 lg:pt-16">
        <motion.div
          initial={{ x: -80, opacity: 0 }}
          whileInView={{ x: 0, opacity: 1 }}
          viewport={{ once: false, amount: 0.25 }}
          transition={{ duration: 0.8, ease }}
          className="relative overflow-hidden rounded-3xl border border-black/15 bg-white/75 p-7"
        >
          <CardRibbon color="#0A84FF" opacity={0.14} />

          <div className="relative z-10">
            <span className="rounded-full bg-[#0A84FF] px-3 py-1 text-xs font-medium text-white">
              Premium
            </span>
            <h3 className="mt-4 font-[family-name:var(--font-serif)] text-2xl text-black md:text-3xl">
              Your Own 1:1 Career Consultant
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-black/65">
              Go premium and get a dedicated one-on-one consultant. You focus on
              your studies, we’ll hunt down the right role and land you the
              interview.
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ x: 80, opacity: 0 }}
          whileInView={{ x: 0, opacity: 1 }}
          viewport={{ once: false, amount: 0.25 }}
          transition={{ duration: 0.8, ease }}
          className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-[#0A84FF] p-7 text-white"
        >
          <CardRibbon color="#FFFFFF" opacity={0.18} />

          <div className="relative z-10">
            <h3 className="font-[family-name:var(--font-serif)] text-2xl md:text-3xl">
              When You Are Ready
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-white/85">
              Your dream job is one click away. Create your free profile in
              seconds, get matched with verified global employers, and take the
              next big step in your career.
            </p>
          </div>

          <Link
            href="/login"
            className="relative z-10 mt-6 self-start rounded-full bg-[#F5F5EF] px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-black hover:text-[#F5F5EF]"
          >
            Connect
          </Link>
        </motion.div>
      </div>
    </div>
  );
}