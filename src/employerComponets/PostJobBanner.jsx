"use client";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, useScroll, useTransform } from "framer-motion";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";

const REASONS = [
  {
    italicPart: "Post free,",
    regularPart: "hire globally",
    description:
      "Reach thousands of verified candidates ready to work—from IT specialists to home chefs and hospitality staff. Publish your opening in minutes at zero listing cost.",
  },
  {
    italicPart: "Verified talent",
    regularPart: "in one system",
    description:
      "Skip endless screening and fragmented job boards. Every applicant profile is structured for fast review so you connect directly with job-ready professionals.",
  },
  {
    italicPart: "Speed built",
    regularPart: "for growing teams",
    description:
      "Whether you are filling one urgent role or scaling an entire workforce across borders, our streamlined hiring flow takes you from job post to interview in days.",
  },
  {
    italicPart: "Every skill",
    regularPart: "under one roof",
    description:
      "From corporate engineers and designers to domestic helpers, drivers, and service staff—hire across blue-collar and white-collar roles seamlessly.",
  },
  {
    italicPart: "Direct contact,",
    regularPart: "zero middlemen",
    description:
      "Connect straight with shortlisted applicants without agency markups or hidden commissions, keeping your hiring fast, transparent, and budget-friendly.",
  },
  {
    italicPart: "Smart dashboard",
    regularPart: "for easy tracking",
    description:
      "Manage active job posts, review applicant profiles, and organize interviews from one clean employer workspace built for clarity and speed.",
  },
];

export default function PostJobBanner() {
  const router = useRouter();
  const sectionRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  const headingY = useTransform(scrollYProgress, [0, 0.35, 1], ["24vh", "0vh", "0vh"]);
  const headingScale = useTransform(scrollYProgress, [0, 0.35, 1], [1.08, 1, 1]);

  const introSubOpacity = useTransform(scrollYProgress, [0, 0.2, 1], [1, 0, 0]);
  const introSubY = useTransform(scrollYProgress, [0, 0.2, 1], [0, -14, -14]);

  const ribbonOpacity = useTransform(scrollYProgress, [0, 0.35, 1], [0.95, 0.12, 0.12]);

  const columnsOpacity = useTransform(scrollYProgress, [0.2, 0.45, 1], [0, 1, 1]);
  const columnsY = useTransform(scrollYProgress, [0.2, 0.45, 1], [32, 0, 0]);

  const bottomRowOpacity = useTransform(scrollYProgress, [0.32, 0.55, 1], [0, 1, 1]);
  const bottomRowY = useTransform(scrollYProgress, [0.32, 0.55, 1], [32, 0, 0]);

  const handlePostJobClick = async () => {
    const user = auth.currentUser;
    if (!user) {
      router.push("/employer/onboarding?redirect=create-job");
      return;
    }
    const empLoggedOut = sessionStorage.getItem("empLoggedOut");
    if (empLoggedOut === "true") {
      router.push("/employer/onboarding?mode=switch&redirect=create-job");
      return;
    }
    try {
      const empDoc = await getDoc(doc(db, "employers", user.uid));
      router.push(
        empDoc.exists()
          ? "/employer/dashboard/create-job"
          : "/employer/onboarding?redirect=create-job"
      );
    } catch (error) {
      console.error("Firestore error:", error.message);
    }
  };

  return (
    <section
      ref={sectionRef}
      className="relative w-full h-[210vh] bg-[#F5F5EF] text-[#141414]"
      style={{ fontFamily: "'Sora', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <div className="sticky top-0 min-h-svh w-full overflow-hidden flex flex-col justify-between pt-20 md:pt-24 pb-10 md:pb-12 px-5 sm:px-10 md:px-16">
        <motion.div
          style={{ opacity: ribbonOpacity }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
        >
          <svg
            viewBox="0 0 1440 520"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-[106%] max-w-none h-auto"
            preserveAspectRatio="xMidYMid slice"
          >
            <path
              d="M-40 430 C 95 290, 225 90, 145 55 C 65 20, 75 235, 250 315 C 440 400, 610 265, 795 280 C 980 295, 1185 415, 1340 310 C 1450 235, 1405 70, 1315 85 C 1225 100, 1270 295, 1490 385"
              stroke="#3B82F6"
              strokeWidth="36"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-col my-auto">
          <motion.div
            style={{ y: headingY, scale: headingScale }}
            className="w-full text-center origin-top flex flex-col items-center"
          >
            <h2 className="text-[clamp(40px,8vw,104px)] leading-[0.95] font-extrabold tracking-[-0.03em] text-[#141414] uppercase select-none m-0">
              WHY US?
            </h2>

            <motion.p
              style={{ opacity: introSubOpacity, y: introSubY }}
              className="mt-4 max-w-md text-[14.5px] sm:text-[16px] leading-relaxed font-medium text-[#141414]/80 pointer-events-none"
            >
              Built for employers who want verified talent, faster hiring, and
              zero friction—all in one place.
            </motion.p>
          </motion.div>

          <motion.div
            style={{ opacity: columnsOpacity, y: columnsY }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 md:gap-x-10 gap-y-6 md:gap-y-7 -mt-6 md:-mt-4"
          >
            {REASONS.map((item, idx) => (
              <div key={idx} className="flex flex-col">
                <h3 className="text-[19px] sm:text-[21px] leading-[1.2] font-bold tracking-tight text-[#141414] mb-2">
                  <span className="italic font-normal text-[#3B82F6]">
                    {item.italicPart}
                  </span>{" "}
                  {item.regularPart}
                </h3>
                <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#141414]/70 font-normal m-0">
                  {item.description}
                </p>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          style={{ opacity: bottomRowOpacity, y: bottomRowY }}
          className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-center pt-6"
        >
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handlePostJobClick}
            className="inline-flex items-center justify-center bg-[#3B82F6] text-white text-[13.5px] font-semibold uppercase tracking-[0.08em] px-8 py-4 rounded-xl shadow-[0_8px_24px_rgba(59,130,246,0.28)] hover:bg-[#141414] hover:shadow-[0_8px_24px_rgba(20,20,20,0.22)] transition-colors duration-200 border-none cursor-pointer"
          >
            Post a Job For Free
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}