"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import avatars from "@/images/avatars.png";
import About from "@/components/About";
import Premium from "@/components/Premium";
import WhyJobsAbroad from "@/components/WhyJobsAbroad";
import Contact from "@/components/Contact";
import { motion, MotionConfig } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const tags = [
  "Remote",
  "Full-time",
  "Internship",
  "Freelance",
  "Part-time",
];

const TAG_FILTER_MAP = {
  Remote: { workType: "Remote" },
  "Full-time": { jobType: "Full-time" },
  Internship: { jobType: "Internship" },
  Freelance: { jobType: "Freelance" },
  "Part-time": { jobType: "Part-time" },
};

const ease = [0.22, 1, 0.36, 1];

const rise = (delay = 0) => ({
  initial: { y: "110%" },
  animate: { y: 0 },
  transition: { duration: 0.9, ease, delay },
});

const BLUE = "#3B82F6"; // same blue as the logo

/* Full ribbon (two curls), large desktop only (1280px and up) */
const FullRibbon = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute top-0 right-0 z-0 hidden h-[340px] w-[490px] overflow-hidden min-[1280px]:block"
  >
    <svg viewBox="0 0 490 340" fill="none" className="h-full w-full">
      <path
        d="M 105 -18
           C 130 42, 185 88, 232 72
           C 272 58, 245 16, 195 45
           C 138 78, 136 168, 205 224
           C 262 270, 338 242, 322 198
           C 308 158, 246 196, 315 252
           C 375 300, 445 302, 515 292"
        stroke="#000000"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

/* Small ribbon (one curl), 630px to 1279px.
   It starts below the navbar, so it never touches the nav items. */
const SmallRibbon = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute top-[84px] right-0 z-0 hidden h-[116px] w-[170px] overflow-hidden min-[630px]:block md:top-[92px] md:h-[150px] md:w-[220px] min-[1280px]:hidden"
  >
    <svg viewBox="0 0 250 170" fill="none" className="h-full w-full">
      <path
        d="M 60 8
           C 75 42, 110 64, 140 54
           C 165 46, 150 22, 120 40
           C 85 62, 90 112, 135 137
           C 165 154, 205 150, 262 142"
        stroke="#000000"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

export default function Page() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/dashboard");
      } else {
        setCheckingSession(false);
      }
    });
    return () => unsub();
  }, [router]);

  const goToJobs = (params) => {
    const qs = new URLSearchParams(params).toString();
    const jobsUrl = `/dashboard/jobs${qs ? `?${qs}` : ""}`;

    if (auth.currentUser) {
      router.push(jobsUrl);
    } else {
      router.push(`/login?redirect=${encodeURIComponent(jobsUrl)}`);
    }
  };

  const handleFindOpportunities = () => {
    const trimmed = searchText.trim();
    goToJobs(trimmed ? { q: trimmed } : {});
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleFindOpportunities();
    }
  };

  const handleTagClick = (tag) => {
    goToJobs(TAG_FILTER_MAP[tag] || {});
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F5F5EF]">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-black" />
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Navbar />
      <div className="relative w-full bg-[#F5F5EF]">
        <FullRibbon />
        <SmallRibbon />

        <div className="relative z-10 flex min-h-[88vh] w-full items-center overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
          <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-end gap-10 px-6 md:px-10 lg:grid-cols-2 lg:gap-12">
            <div className="pb-2 lg:pb-0">
              <h1 className="font-[family-name:var(--font-serif)] text-[clamp(3rem,5.6vw,5rem)] font-normal leading-[1.02] tracking-tight text-black">
                <span className="block overflow-hidden pb-1">
                  <motion.span className="block" {...rise(0.1)}>
                    Hey,
                  </motion.span>
                </span>
                <span className="block overflow-hidden pb-2">
                  <motion.span className="block" {...rise(0.25)}>
                    I’m Jobs Abroad.
                  </motion.span>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7, ease, delay: 0.6 }}
                className="mt-4 font-[family-name:var(--font-serif)] text-2xl text-black md:text-3xl"
              >
                Every skill has a place here.
              </motion.p>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7, ease, delay: 0.75 }}
                className="mt-5 max-w-lg text-base leading-relaxed text-black/65 md:text-lg"
              >
                From first jobs to dream careers, we connect every kind of talent
                with companies that value who you truly are.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease, delay: 0.9 }}
                className="mt-8"
              >
                <div className="flex w-full max-w-xl items-center gap-2 rounded-full border border-black/15 bg-white/70 p-1.5 pl-4 transition-colors focus-within:border-black md:p-2 md:pl-6">
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    aria-label="What kind of work are you looking for?"
                    placeholder="Chef, driver, doctor…"
                    className="min-w-0 flex-1 bg-transparent text-sm text-black outline-none placeholder:text-black/40 md:text-base"
                  />
                  <button
                    onClick={handleFindOpportunities}
                    className="shrink-0 cursor-pointer rounded-full bg-[#3B82F6] px-4 py-2.5 text-sm font-medium text-white transition-colors duration-300 hover:bg-black md:px-6 md:py-3 md:text-base"
                  >
                    Find Opportunities
                  </button>
                </div>

                <div className="mt-4 flex max-w-xl flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2">
                  <span className="mr-1 hidden text-xs text-black/45 sm:inline md:text-sm">Popular:</span>
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagClick(tag)}
                      className="cursor-pointer whitespace-nowrap rounded-full border border-black/15 px-2.5 py-1 text-[11px] text-black/70 transition-colors duration-200 hover:border-black hover:bg-black hover:text-[#F5F5EF] sm:px-3 sm:text-xs md:text-[13px]"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, x: 48 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1, ease, delay: 0.5 }}
              className="w-full lg:ml-auto lg:max-w-[720px]"
            >
              <Image
                src={avatars}
                alt="People from every profession: builders, doctors, chefs, engineers, students and more"
                className="block h-auto w-full object-contain"
                priority
              />
            </motion.div>
          </main>
        </div>
      </div>

      <section id="about">
        <About />
      </section>

      <section id="why-us">
        <WhyJobsAbroad />
      </section>

      <section id="premium">
        <Premium />
      </section>

      <section id="contact">
        <Contact />
      </section>

      <Footer />
    </MotionConfig>
  );
}