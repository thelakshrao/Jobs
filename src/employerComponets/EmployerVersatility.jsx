"use client";
import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import y1 from "@/images/why-1.png";
import y2 from "@/images/why-2.png";
import y3 from "@/images/why-3.png";

const SUPPORT_CARDS = [
  {
    id: 1,
    featured: true,
    avatar: y1,
    name: "Ananya R.",
    role: "Operations Head needing verified applicants immediately for urgent roles — handled anytime by our hiring desk.",
    messages: [
      {
        from: "employer",
        text: "We need 4 skilled technicians and a site supervisor ready to join within 48 hours.",
      },
      {
        from: "team",
        text: "On it! Sharing 9 pre-verified, ready-to-join profiles right now.",
      },
      {
        from: "team",
        text: "Available 24/7 whenever urgent openings come up.",
      },
    ],
  },
  {
    id: 2,
    featured: false,
    avatar: y2,
    name: "Vikram M.",
    role: "Facility Manager scaling across locations — we handle mass and bulk hiring for both skilled and service teams.",
    messages: [
      {
        from: "employer",
        text: "We are launching a new facility and need 40+ hospitality, support, and operations staff.",
      },
      {
        from: "team",
        text: "We've organized your bulk pipeline by role, experience, and shift availability.",
      },
      {
        from: "team",
        text: "Your first batch of 25 screened candidates is ready!",
      },
    ],
  },
  {
    id: 3,
    featured: false,
    avatar: y3,
    name: "Riya S.",
    role: "Tech Founder short on bandwidth — we filter applications, shortlist top matches, and schedule interviews.",
    messages: [
      {
        from: "employer",
        text: "Can you help shortlist the best full-stack developers and coordinate their interview slots?",
      },
      {
        from: "team",
        text: "Done! Top 6 candidates shortlisted and calendar invites sent for tomorrow.",
      },
      {
        from: "team",
        text: "Just show up and meet your best fits.",
      },
    ],
  },
  {
    id: 4,
    featured: false,
    avatar: y1,
    name: "Kabir T.",
    role: "Hospitality Director needing anytime dedicated support — from home chefs to corporate leads, we stay on call.",
    messages: [
      {
        from: "employer",
        text: "It's late evening, can we update our job requirements before tomorrow's drive?",
      },
      {
        from: "team",
        text: "Always here for you—updated your listing and notified matching applicants.",
      },
      {
        from: "team",
        text: "Zero delays, whenever you need us.",
      },
    ],
  },
];

export default function TalentCategories() {
  const sliderRef = useRef(null);
  const router = useRouter();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollButtons = () => {
    const el = sliderRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, []);

  /* slide by exactly one card (its width + the gap), whatever the screen size */
  const handleSlide = (direction) => {
    const el = sliderRef.current;
    if (!el) return;
    const first = el.firstElementChild;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 20;
    const scrollAmount = first ? first.getBoundingClientRect().width + gap : 300;
    el.scrollBy({
      left: direction === "right" ? scrollAmount : -scrollAmount,
      behavior: "smooth",
    });
  };

  return (
    <section
      className="relative w-full bg-[#F5F5EF] text-[#141414] py-8 md:py-12 overflow-hidden"
      style={{ fontFamily: "'Sora', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <div className="max-w-6xl mx-auto px-5 sm:px-10 md:px-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-6 md:mb-8">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <h2 className="text-[clamp(28px,4.5vw,48px)] leading-[1.1] font-bold tracking-tight text-[#141414] mb-3">
              Always available for{" "}
              <span className="italic font-normal text-[#3B82F6]">
                every hiring need
              </span>
            </h2>

            <motion.button
              whileHover={{ x: 3 }}
              onClick={() =>
                router.push("/employer/onboarding?redirect=create-job")
              }
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#3B82F6] hover:text-[#141414] transition-colors bg-transparent border-none cursor-pointer p-0"
            >
              <span>Get Started</span>
              <ArrowUpRight size={16} strokeWidth={2.4} />
            </motion.button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full md:w-auto md:max-w-sm flex-col gap-3 md:gap-3.5"
          >
            <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#141414]/65 m-0 max-w-md md:max-w-none">
              Beyond our platform, our team stands beside employers anytime—for
              urgent applicants, mass hiring drives, candidate shortlisting, and
              interview scheduling.
            </p>

            {/* arrows always sit at the far right */}
            <div className="flex w-full items-center justify-end gap-2 min-h-[40px]">
              {canScrollLeft && (
                <button
                  onClick={() => handleSlide("left")}
                  aria-label="Scroll left"
                  className="w-10 h-10 rounded-full border border-black/15 bg-white text-[#141414] hover:bg-[#141414] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
              )}
              {canScrollRight && (
                <button
                  onClick={() => handleSlide("right")}
                  aria-label="Scroll right"
                  className="w-10 h-10 rounded-full border border-black/15 bg-white text-[#141414] hover:bg-[#3B82F6] hover:border-[#3B82F6] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* overflow-y-hidden + extra top/bottom padding: nothing can scroll
          vertically in here, so the top of a card is never cut off */}
      <div
        ref={sliderRef}
        onScroll={updateScrollButtons}
        className="flex gap-3 sm:gap-5 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth py-4 px-5 sm:px-10 md:px-[max(3.5rem,calc((100vw-72rem)/2+3.5rem))] no-scrollbar"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {SUPPORT_CARDS.map((card, index) => (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{
              duration: 0.95,
              delay: index * 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
            /* zoom only, the card never moves up */
            whileHover={{
              scale: 1.025,
              transition: { duration: 0.3, delay: 0 },
            }}
            className={`w-[262px] min-[400px]:w-[285px] sm:w-[320px] lg:w-[375px] shrink-0 rounded-3xl p-4 sm:p-5 lg:p-7 flex flex-col justify-between transition-shadow duration-300 ${card.featured
                ? "bg-[#3B82F6] text-white"
                : "bg-white text-[#141414] border border-black/[0.07]"
              }`}
          >
            <div>
              <div className="relative w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-full overflow-hidden mb-3 lg:mb-4 border-2 border-white/40 bg-[#ECECE4]">
                <Image
                  src={card.avatar}
                  alt={card.name}
                  fill
                  className="object-cover"
                />
              </div>

              <h3
                className={`text-[16px] sm:text-[17px] lg:text-[19px] font-bold tracking-tight mb-1 lg:mb-1.5 ${card.featured ? "text-white" : "text-[#141414]"
                  }`}
              >
                {card.name}
              </h3>

              <p
                className={`text-[11.5px] sm:text-[12px] lg:text-[12.5px] leading-relaxed mb-4 lg:mb-6 ${card.featured ? "text-white/85" : "text-[#141414]/60"
                  }`}
              >
                {card.role}
              </p>
            </div>

            <div className="flex flex-col gap-2 lg:gap-2.5 mt-auto">
              {card.messages.map((msg, mIdx) => {
                const isEmployer = msg.from === "employer";
                return (
                  <motion.div
                    key={mIdx}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{
                      duration: 0.7,
                      delay: index * 0.15 + mIdx * 0.16 + 0.25,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`flex ${isEmployer ? "justify-start" : "justify-end"
                      }`}
                  >
                    <div
                      className={`max-w-[88%] lg:max-w-[85%] rounded-2xl px-3 py-2 lg:px-4 lg:py-3 text-[11.5px] sm:text-[12px] lg:text-[12.5px] leading-relaxed ${card.featured
                          ? isEmployer
                            ? "bg-white/18 text-white rounded-bl-sm"
                            : "bg-white/25 text-white font-medium rounded-br-sm"
                          : isEmployer
                            ? "bg-[#F3F3EE] text-[#141414]/85 rounded-bl-sm"
                            : "bg-[#EAEAE3] text-[#141414] font-medium rounded-br-sm"
                        }`}
                    >
                      {msg.text}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}