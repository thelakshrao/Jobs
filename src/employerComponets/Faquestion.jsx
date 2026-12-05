"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useMotionValueEvent,
} from "framer-motion";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "How do I create a Jobs Abroad for Employers account for free?",
    steps: [
      "Click 'Get Started' or 'Post a Job' on the employer page.",
      "Enter your company details and verify your account in seconds.",
      "Access your Employer Dashboard immediately to publish openings and manage hiring.",
    ],
  },
  {
    question: "How much does it cost to post a job?",
    answer:
      "Posting a job on Jobs Abroad is completely free. You can publish your opening in minutes and start reaching skilled candidates without any upfront cost.",
  },
  {
    question: "What kind of talent can I find on this platform?",
    steps: [
      "Tech & Corporate: Software developers, analysts, designers, and project leads.",
      "Skilled Trades: Technicians, electricians, artisans, and specialized field workers.",
      "Hospitality & Home Services: Home chefs, housekeeping, drivers, and support staff.",
    ],
  },
  {
    question: "How do I manage applicants once I post a job?",
    answer:
      "Once your job is live, you can filter applicants by skills, experience, and location right from your Employer Dashboard, so you only review candidates who genuinely fit the role.",
  },
  {
    question: "Can I message and schedule interviews directly with candidates?",
    steps: [
      "Open any applicant's verified profile from your Employer Dashboard.",
      "Send direct messages or shortlist your top picks in one click.",
      "Schedule interview slots directly inside the workspace with zero third-party tools.",
    ],
  },
  {
    question: "Are candidate profiles and resumes verified?",
    answer:
      "Yes, we verify candidate profiles and resumes so you can make hiring decisions with confidence and less guesswork about who you're actually getting.",
  },
  {
    question: "How long does it take for my job posting to go live?",
    answer:
      "Your job posting goes live within minutes of submission, putting it in front of thousands of job seekers actively browsing Jobs Abroad right away.",
  },
  {
    question: "Can I edit or close a job posting after publishing it?",
    answer:
      "Yes. You can edit job details or close a posting anytime from your Employer Dashboard — useful once you've found the right candidate or need to update the role.",
  },
];

function FaqCard({ faq, isOpen, onToggle, itemRef }) {
  return (
    <div
      ref={itemRef}
      className="w-full shrink-0 rounded-[22px] bg-white border border-black/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-colors duration-200 hover:border-[#3B82F6]/40 overflow-hidden"
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-4 px-5 sm:px-7 py-4 sm:py-5 text-left bg-transparent border-none cursor-pointer"
      >
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <span className="text-[18px] sm:text-[20px] font-extrabold text-[#141414] shrink-0">
            Q
          </span>
          <span className="w-[1.5px] h-5 bg-[#141414]/25 shrink-0" />
          <span className="text-[14px] sm:text-[15.5px] font-semibold text-[#141414] leading-snug">
            {faq.question}
          </span>
        </div>

        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${isOpen
              ? "bg-[#3B82F6] text-white"
              : "bg-[#F5F5EF] text-[#141414]/70"
            }`}
        >
          <ChevronDown size={16} strokeWidth={2.5} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 sm:px-7 pb-5 pt-1 pl-9 sm:pl-16">
              <div className="flex items-start gap-3.5 sm:gap-4">
                <span className="text-[17px] sm:text-[19px] font-extrabold text-[#3B82F6] shrink-0 leading-tight">
                  A
                </span>
                <span className="w-[1.5px] self-stretch min-h-[22px] bg-[#3B82F6]/40 shrink-0" />

                {faq.steps ? (
                  <div className="flex flex-col gap-2 flex-1">
                    {faq.steps.map((stepText, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.28,
                          delay: idx * 0.09,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex items-start gap-2.5 text-[13px] sm:text-[14px] leading-relaxed text-[#141414]/75 font-normal"
                      >
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#3B82F6]/12 text-[#3B82F6] text-[11px] font-bold shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{stepText}</span>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#141414]/75 font-normal m-0">
                    {faq.answer}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function HowItWorksPage() {
  const [openIndex, setOpenIndex] = useState(-1);
  const [isFullyRevealed, setIsFullyRevealed] = useState(false);
  const sectionRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const itemRefs = useRef([]);
  const router = useRouter();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    setIsFullyRevealed(latest >= 0.45);
  });

  const headingY = useTransform(
    scrollYProgress,
    [0, 0.34, 1],
    ["22vh", "0vh", "0vh"]
  );
  const headingScale = useTransform(
    scrollYProgress,
    [0, 0.34, 1],
    [1.06, 1, 1]
  );

  const introSubOpacity = useTransform(
    scrollYProgress,
    [0, 0.18, 1],
    [1, 0, 0]
  );
  const introSubY = useTransform(scrollYProgress, [0, 0.18, 1], [0, -14, -14]);

  const ribbonOpacity = useTransform(
    scrollYProgress,
    [0, 0.34, 1],
    [0.9, 0.1, 0.1]
  );

  const contentOpacity = useTransform(
    scrollYProgress,
    [0.2, 0.45, 1],
    [0, 1, 1]
  );
  const contentY = useTransform(scrollYProgress, [0.2, 0.45, 1], [20, 0, 0]);

  const buttonOpacity = useTransform(
    scrollYProgress,
    [0.3, 0.54, 1],
    [0, 1, 1]
  );
  const buttonY = useTransform(scrollYProgress, [0.3, 0.54, 1], [16, 0, 0]);

  const handleToggle = (i) => {
    if (!isFullyRevealed) return;
    const willOpen = openIndex !== i;
    setOpenIndex(willOpen ? i : -1);

    if (willOpen) {
      setTimeout(() => {
        const container = scrollContainerRef.current;
        const item = itemRefs.current[i];
        if (container && item) {
          const targetTop = item.offsetTop - container.offsetTop;
          container.scrollTo({ top: targetTop, behavior: "smooth" });
        }
      }, 330);
    }
  };

  return (
    <section
      ref={sectionRef}
      className="relative w-full h-[185vh] bg-[#F5F5EF] text-[#141414]"
      style={{ fontFamily: "'Sora', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <div className="sticky top-0 h-svh w-full overflow-hidden flex flex-col justify-center gap-3.5 md:gap-4 pt-16 pb-4 px-4 sm:px-8 md:px-14">
        <motion.div
          style={{ opacity: ribbonOpacity }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
        >
          <svg
            viewBox="0 0 1440 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-[104%] max-w-none h-auto"
            preserveAspectRatio="xMidYMid slice"
          >
            <path
              d="M-30 330 C 90 220, 195 75, 130 48 C 65 20, 75 185, 225 245 C 390 310, 565 215, 735 225 C 905 235, 1115 320, 1265 240 C 1365 185, 1330 58, 1255 70 C 1180 82, 1215 230, 1475 295"
              stroke="#3B82F6"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-col items-center">
          <motion.div
            style={{ y: headingY, scale: headingScale }}
            className="w-full text-center origin-top flex flex-col items-center shrink-0"
          >
            <h1 className="text-[clamp(22px,3.8vw,46px)] leading-[1.1] font-extrabold tracking-[-0.02em] text-[#141414] uppercase whitespace-nowrap select-none m-0">
              Frequently Asked{" "}
              <span className="italic font-normal text-[#3B82F6]">
                Questions
              </span>
            </h1>

            <motion.p
              style={{ opacity: introSubOpacity, y: introSubY }}
              className="mt-2.5 max-w-md text-[14px] sm:text-[15px] leading-relaxed font-medium text-[#141414]/75 pointer-events-none"
            >
              Everything you need to know about posting jobs, screening
              verified candidates, and hiring faster on Jobs Abroad.
            </motion.p>
          </motion.div>

          <motion.div
            style={{ opacity: contentOpacity, y: contentY }}
            className={`w-full max-w-3xl -mt-7 sm:-mt-6 ${isFullyRevealed ? "pointer-events-auto" : "pointer-events-none"
              }`}
          >
            <div
              ref={scrollContainerRef}
              className={`w-full h-[328px] sm:h-[344px] pr-1.5 flex flex-col gap-3 scroll-smooth ${isFullyRevealed
                  ? "overflow-y-auto overflow-x-hidden"
                  : "overflow-hidden"
                }`}
            >
              {faqs.map((faq, i) => (
                <FaqCard
                  key={i}
                  faq={faq}
                  isOpen={openIndex === i}
                  onToggle={() => handleToggle(i)}
                  itemRef={(el) => (itemRefs.current[i] = el)}
                />
              ))}
            </div>
          </motion.div>
        </div>

        <motion.div
          style={{ opacity: buttonOpacity, y: buttonY }}
          className={`relative z-10 max-w-3xl w-full mx-auto flex items-center justify-center shrink-0 ${isFullyRevealed ? "pointer-events-auto" : "pointer-events-none"
            }`}
        >
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() =>
              router.push("/employer/onboarding?redirect=create-job")
            }
            className="inline-flex items-center justify-center bg-[#3B82F6] text-white text-[13.5px] font-semibold uppercase tracking-[0.08em] px-8 py-3.5 rounded-xl shadow-[0_8px_24px_rgba(59,130,246,0.28)] hover:bg-[#141414] hover:shadow-[0_8px_24px_rgba(20,20,20,0.22)] transition-colors duration-200 border-none cursor-pointer"
          >
            Get Started
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}