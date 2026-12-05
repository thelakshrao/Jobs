"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import step1Img from "@/images/how-step-1.png";
import step2Img from "@/images/how-step-2.png";
import step3Img from "@/images/how-step-3.png";
import step4Img from "@/images/how-step-4.png";

const VERTICAL_STEPS = [
  {
    number: "1",
    tag: "Instant Launch",
    title: "Publish Your Role in Minutes",
    desc: "Craft a crisp listing with role requirements and reach thousands of active, job-ready candidates immediately.",
    image: step1Img,
    pillColor: "bg-[#3B82F6] text-white",
    arrowBg: "bg-[#3B82F6] text-white",
  },
  {
    number: "2",
    tag: "Precision Match",
    title: "Discover Pre-Screened Talent",
    desc: "Filter effortlessly by verified skills, experience, and availability so you only review top-fitting applicants.",
    image: step2Img,
    pillColor: "bg-[#3B82F6] text-white",
    arrowBg: "bg-[#3B82F6] text-white",
  },
  {
    number: "3",
    tag: "Direct Connect",
    title: "Shortlist & Schedule Seamlessly",
    desc: "Chat directly with candidates, lock in interview slots, and manage your entire pipeline from one workspace.",
    image: step3Img,
    pillColor: "bg-[#141414] text-white",
    arrowBg: "bg-[#141414] text-white",
  },
];

export default function HiringProcess() {
  const router = useRouter();

  const handleGetStarted = () => {
    router.push("/employer/onboarding?redirect=create-job");
  };

  return (
    <section
      id="how-it-works"
      className="relative w-full bg-[#F5F5EF] text-[#141414] py-8 md:py-12 px-5 sm:px-10 md:px-14 overflow-hidden"
      style={{ fontFamily: "'Sora', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <div className="pointer-events-none absolute -left-24 top-4 w-[420px] sm:w-[540px] md:w-[640px] h-auto z-0 opacity-20">
        <svg
          viewBox="0 0 600 620"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-auto"
        >
          <path
            d="M110 -30 C 10 120, 40 310, 210 295 C 365 280, 340 105, 195 145 C 50 185, 65 420, 285 485 C 445 530, 560 470, 630 430"
            stroke="#3B82F6"
            strokeWidth="34"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7 md:mb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#141414] text-white text-[11px] font-semibold uppercase tracking-[0.16em]">
            How It Works
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#141414]/60">
            End-to-End Hiring System
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 md:gap-9 items-start">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4 flex flex-col justify-between h-full"
          >
            <div>
              <h2 className="text-[clamp(30px,4vw,44px)] leading-[1.1] font-bold tracking-tight text-[#141414] mb-4">
                Manage Jobs, Applicants &{" "}
                <span className="italic font-normal text-[#3B82F6]">
                  Interviews
                </span>{" "}
                in One Place
              </h2>

              <p className="text-[14px] leading-relaxed text-[#141414]/65 mb-6 max-w-sm">
                A streamlined four-step workflow designed to take you from an
                open role to a confirmed hire without agency delays or clutter.
              </p>
            </div>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleGetStarted}
              aria-label="Start hiring"
              className="w-12 h-12 rounded-2xl bg-[#141414] text-white hover:bg-[#3B82F6] transition-colors duration-200 flex items-center justify-center border-none cursor-pointer shadow-md"
            >
              <ArrowUpRight size={22} strokeWidth={2.2} />
            </motion.button>
          </motion.div>

          <div className="lg:col-span-8 flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5">
              {VERTICAL_STEPS.map((step, index) => (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 32 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.85,
                    delay: index * 0.14,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -6 }}
                  className="group relative h-[350px] sm:h-[380px] rounded-3xl overflow-hidden bg-[#141414] shadow-[0_10px_28px_rgba(0,0,0,0.08)] flex flex-col justify-between p-5"
                >
                  <Image
                    src={step.image}
                    alt={step.title}
                    fill
                    className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-white text-[#141414] text-[12.5px] font-bold flex items-center justify-center shadow-sm">
                      {step.number}
                    </span>
                  </div>

                  <div className="relative z-10 mt-auto">
                    <h3 className="text-[16px] font-bold text-white leading-snug mb-1.5">
                      {step.title}
                    </h3>
                    <p className="text-[12px] leading-relaxed text-white/80 mb-4">
                      {step.desc}
                    </p>

                    <button
                      onClick={handleGetStarted}
                      className="inline-flex items-center bg-transparent border-none p-0 cursor-pointer"
                    >
                      <span
                        className={`px-4 py-2 rounded-full text-[11.5px] font-semibold tracking-wide ${step.pillColor}`}
                      >
                        {step.tag}
                      </span>
                      <span
                        className={`-ml-1.5 w-8 h-8 rounded-full flex items-center justify-center ${step.arrowBg} border-2 border-black/20`}
                      >
                        <ArrowUpRight size={14} strokeWidth={2.5} />
                      </span>
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.9,
                delay: 0.35,
                ease: [0.22, 1, 0.36, 1],
              }}
              whileHover={{ y: -5 }}
              className="group relative min-h-[205px] sm:min-h-[215px] rounded-3xl overflow-hidden bg-[#141414] shadow-[0_10px_28px_rgba(0,0,0,0.08)] p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6"
            >
              <Image
                src={step4Img}
                alt="Hire with verified certainty"
                fill
                className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/30" />

              <div className="relative z-10 max-w-md flex flex-col justify-between h-full">
                <span className="w-8 h-8 rounded-full bg-white text-[#141414] text-[12.5px] font-bold flex items-center justify-center shadow-sm mb-4">
                  4
                </span>

                <div>
                  <h3 className="text-[19px] sm:text-[21px] font-bold text-white leading-snug mb-1.5">
                    Hire With Verified Certainty
                  </h3>
                  <p className="text-[12.5px] sm:text-[13px] leading-relaxed text-white/80 m-0">
                    Every profile comes with validated credentials and work
                    history, eliminating guesswork so you onboard the right
                    person with total confidence.
                  </p>
                </div>
              </div>

              <div className="relative z-10 shrink-0">
                <button
                  onClick={handleGetStarted}
                  className="inline-flex items-center bg-transparent border-none p-0 cursor-pointer"
                >
                  <span className="px-5 py-2.5 rounded-full text-[12px] font-semibold tracking-wide bg-[#3B82F6] text-white">
                    Confirm & Onboard
                  </span>
                  <span className="-ml-1.5 w-9 h-9 rounded-full flex items-center justify-center bg-[#3B82F6] text-white border-2 border-black/20">
                    <ArrowUpRight size={15} strokeWidth={2.5} />
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}