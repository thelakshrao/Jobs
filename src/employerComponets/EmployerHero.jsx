"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { auth } from "@/lib/firebase";
import { getEmployerDestination } from "@/lib/employerRouting";
import EmployerAuthModal from "@/employerComponets/EmployerAuthModal";
import emphero from "@/images/emphero.jpg";
import empHero1 from "@/images/emphero1.jpg";

const container = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.12, delayChildren: 0.08 },
  },
};

const item = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function EmployerHero() {
  const router = useRouter();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const handlePostJobClick = async () => {
    const user = auth.currentUser;
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const dest = await getEmployerDestination(user.uid, {
      redirect: "create-job",
    });
    router.push(dest);
  };

  const handleAuthed = async (user) => {
    setAuthModalOpen(false);
    const dest = await getEmployerDestination(user.uid, {
      redirect: "create-job",
    });
    router.push(dest);
  };

  const handleHowItWorksClick = () => {
    const section = document.getElementById("how-it-works");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      className="relative w-full bg-[#F5F5EF] text-[#141414] pt-24 pb-8 md:pb-10 px-4 sm:px-8 md:px-14 overflow-hidden"
      style={{ fontFamily: "'Sora', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <motion.div
        variants={container}
        initial="hidden"
        animate="visible"
        className="relative z-10 max-w-6xl mx-auto flex flex-col items-center"
      >
        {/* ---------- headline block (smaller below 1024px) ---------- */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-9 md:mb-10 flex flex-col items-center">
          <motion.span
            variants={item}
            className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-white mb-3 sm:mb-3.5 px-3.5 sm:px-4 py-1.5 rounded-full bg-[#141414]"
          >
            For Employers
          </motion.span>

          <motion.h1
            variants={item}
            className="text-[28px] sm:text-[clamp(32px,5vw,44px)] lg:text-[clamp(34px,5.5vw,58px)] leading-[1.1] font-bold tracking-tight text-[#141414] mb-3 sm:mb-3.5"
          >
            Hire{" "}
            <span className="italic font-normal text-[#3B82F6]">
              Verified Talent
            </span>{" "}
            Without the Wait.
          </motion.h1>

          <motion.p
            variants={item}
            className="text-[#141414]/65 text-[13px] sm:text-sm lg:text-[15px] leading-relaxed max-w-lg mb-5 sm:mb-6"
          >
            From experienced tech specialists to reliable home and service
            staff, connect directly with job-ready candidates built for your
            team.
          </motion.p>

          <motion.div
            variants={item}
            className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
          >
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={handlePostJobClick}
              className="inline-flex items-center gap-2 sm:gap-2.5 bg-[#3B82F6] text-white rounded-full pl-4 sm:pl-5 pr-1.5 sm:pr-2 py-1.5 sm:py-2 text-[12.5px] sm:text-[13.5px] font-semibold tracking-wide hover:bg-[#141414] transition-colors duration-200 border-none cursor-pointer shadow-[0_6px_20px_rgba(59,130,246,0.28)] hover:shadow-[0_6px_20px_rgba(20,20,20,0.22)]"
            >
              Post a Job For Free
              <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 flex items-center justify-center">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleHowItWorksClick}
              className="inline-flex items-center gap-2 text-[#141414] text-[12.5px] sm:text-[13.5px] font-medium border border-black/15 rounded-full px-4 sm:px-5 py-2 sm:py-2.5 hover:bg-[#3B82F6] hover:text-white hover:border-[#3B82F6] transition-colors duration-200 bg-white/70 cursor-pointer"
            >
              How it works
            </motion.button>
          </motion.div>
        </div>

        {/* ---------- cards ----------
            1024px and up: image on the left, cards on the right (as before).
            Below 1024px:  Quick Hire + All Roles side by side, then a short
                           image, then a short Founder's Words card. */}
        <motion.div
          variants={item}
          className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 md:gap-5"
        >
          {/* image */}
          <div className="order-2 lg:order-none lg:col-span-5 relative h-[200px] sm:h-[250px] md:h-[300px] lg:h-auto lg:min-h-[470px] rounded-2xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.06)] bg-[#141414]">
            <Image
              src={emphero}
              alt="Employer working on laptop"
              fill
              priority
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover object-[50%_28%] lg:object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 flex items-center justify-between text-white">
              <span className="text-[11px] sm:text-[12px] font-medium bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15">
                Global & Local Hiring
              </span>
            </div>
          </div>

          {/* right column: a normal box on desktop, "dissolved" below 1024px
              so its two children can be ordered around the image */}
          <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-5">
            <div className="order-1 lg:order-none grid grid-cols-12 gap-3 sm:gap-4 md:gap-5">
              {/* Quick Hire */}
              <div className="col-span-7 relative rounded-2xl overflow-hidden p-4 sm:p-6 md:p-7 flex flex-col justify-between min-h-[205px] sm:min-h-[215px] bg-gradient-to-br from-[#3B82F6] via-[#5494f8] to-[#7fb0fa] text-white shadow-[0_8px_30px_rgba(59,130,246,0.22)]">
                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/15 blur-2xl pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
                    Quick Hire
                  </span>
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                </div>

                <div className="relative z-10 my-3 sm:my-4">
                  <h3 className="text-[15px] sm:text-[20px] font-bold leading-snug mb-1 sm:mb-1.5">
                    Ready to build your team?
                  </h3>
                  <p className="text-[11.5px] sm:text-[13px] text-white/85 leading-relaxed">
                    Publish your opening in seconds and connect directly with
                    verified candidates.
                  </p>
                </div>

                <div className="relative z-10">
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handlePostJobClick}
                    className="inline-flex items-center gap-1.5 sm:gap-2 bg-white text-[#3B82F6] font-semibold text-[12px] sm:text-[13.5px] px-3.5 py-2 sm:px-5 sm:py-2.5 rounded-full shadow-md hover:bg-[#141414] hover:text-white transition-colors duration-200 border-none cursor-pointer"
                  >
                    Post a Job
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
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  </motion.button>
                </div>
              </div>

              {/* All Roles */}
              <div className="col-span-5 rounded-2xl bg-[#ECECE4] border border-black/[0.06] p-3.5 sm:p-6 flex flex-col justify-between min-h-[205px] sm:min-h-[215px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#141414]/55">
                    All Roles
                  </span>
                  <span className="hidden min-[420px]:inline text-[11px] sm:text-[12px] font-bold text-[#3B82F6]">
                    1 System
                  </span>
                </div>

                <div className="my-auto py-2 sm:py-3">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-white text-[#141414] text-[10.5px] sm:text-[12px] font-medium shadow-xs">
                      IT & Tech
                    </span>
                    <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-white text-[#141414] text-[10.5px] sm:text-[12px] font-medium shadow-xs">
                      Home Chefs
                    </span>
                    <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-white text-[#141414] text-[10.5px] sm:text-[12px] font-medium shadow-xs">
                      Service Staff
                    </span>
                    <span className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[#141414] text-white text-[10.5px] sm:text-[12px] font-medium">
                      + More
                    </span>
                  </div>
                </div>

                <p className="text-[10.5px] sm:text-[12px] leading-snug text-[#141414]/60 m-0">
                  Every skill, unified under one roof.
                </p>
              </div>
            </div>

            {/* Founder's Words */}
            <div className="order-3 lg:order-none rounded-2xl bg-[#111214] p-3 sm:p-5 lg:p-7 flex items-center justify-center lg:min-h-[235px] shadow-[0_10px_30px_rgba(0,0,0,0.12)]">
              <div className="w-full max-w-xl bg-white rounded-xl p-4 sm:p-5 lg:p-6 shadow-lg border border-black/5">
                <div className="flex items-center justify-between border-b border-black/[0.07] pb-2.5 mb-3 sm:pb-3 sm:mb-3.5">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.15em] text-[#3B82F6]">
                    Founder&apos;s Words
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-medium text-[#141414]/45">
                    Jobs Abroad
                  </span>
                </div>

                <p className="text-[12.5px] sm:text-[13.5px] lg:text-[14px] text-[#141414]/85 leading-relaxed mb-3 sm:mb-4">
                  &ldquo;Our goal is to build a single, unified platform where
                  searching for any kind of talent becomes effortless. Whether
                  you need a skilled home chef or an experienced IT specialist,
                  every talent you need should be accessible in one trusted
                  system.&rdquo;
                </p>

                <div className="flex items-center justify-between pt-0.5 sm:pt-1">
                  <div className="flex items-center gap-3">
                    <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-black/10 shrink-0">
                      <Image
                        src={empHero1}
                        alt="Mr. Jagdeep Sir"
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <p className="text-[12.5px] sm:text-[13.5px] font-bold text-[#141414] leading-tight m-0">
                        Mr. Jagdeep Singh
                      </p>
                      <p className="text-[11px] sm:text-[11.5px] text-[#141414]/55 m-0">
                        Founder, Jobs Abroad
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <EmployerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthed={handleAuthed}
      />
    </section>
  );
}