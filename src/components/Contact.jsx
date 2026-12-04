"use client";

import React, { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { IoCallOutline, IoMailOutline, IoLocationOutline } from "react-icons/io5";
import { FiArrowUpRight } from "react-icons/fi";
import { motion, useInView, AnimatePresence } from "framer-motion";
import emailjs from "@emailjs/browser";
import contactTeam from "@/images/contact-team.png";

const EMAILJS_SERVICE_ID = "service_3giimhf";
const EMAILJS_TEMPLATE_ID = "template_epgoa86";
const EMAILJS_PUBLIC_KEY = "UHzBWCtmnhUoZASXL";

const BRAND_BLUE = "#0A84FF";

const ADDRESS = "30 Eglinton Ave W, Mississauga, ON L5R 3E7, Canada";
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(ADDRESS);
const PHONE_DISPLAY = "+1 437-967-3178";
const PHONE_HREF = "tel:+14379673178";
const INFO_EMAIL = "info@thejobsabroad.com";
const SUPPORT_EMAIL = "support@thejobsabroad.com";

const ease = [0.22, 1, 0.36, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.08, ease },
  }),
};

const fadeIn = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.6, delay: i * 0.08, ease },
  }),
};

const ContactRibbon = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-12"
  >
    <svg
      viewBox="0 0 1440 860"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
    >
      <path
        d="M -140 760
           C 40 620, 210 430, 175 265
           C 145 145, 35 205, 110 365
           C 195 545, 450 615, 690 505
           C 930 395, 1140 615, 1340 555
           C 1495 510, 1465 190, 1320 215
           C 1190 235, 1275 495, 1560 615"
        stroke={BRAND_BLUE}
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const Contact = () => {
  const formRef = useRef(null);

  const [formData, setFormData] = useState({
    from_name: "",
    from_email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (status !== "success") return;
    const timer = setTimeout(() => setStatus("idle"), 5000);
    return () => clearTimeout(timer);
  }, [status]);

  const leftRef = useRef(null);
  const leftInView = useInView(leftRef, { once: true, margin: "-80px" });

  const rightRef = useRef(null);
  const rightInView = useInView(rightRef, { once: true, margin: "-80px" });

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { from_name, from_email, phone, subject, message } = formData;
    if (!from_name || !from_email || !subject || !message) return;
    setStatus("sending");
    try {
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        { from_name, from_email, phone, subject, message },
        EMAILJS_PUBLIC_KEY,
      );
      setStatus("success");
      setFormData({
        from_name: "",
        from_email: "",
        phone: "",
        subject: "",
        message: "",
      });
    } catch (err) {
      console.error("EmailJS error:", err);
      setStatus("error");
    }
  };

  // Slightly smaller inputs between 700px and 1023px
  const inputClass =
    "w-full rounded-xl border border-black/15 bg-[#F5F5EF] px-4 py-3 text-sm text-black outline-none placeholder:text-black/40 focus:border-[#0A84FF] focus:bg-white transition-colors min-[700px]:px-3 min-[700px]:py-2 min-[700px]:text-xs lg:px-4 lg:py-3 lg:text-sm";

  const labelClass =
    "text-[10px] font-bold uppercase tracking-wider text-black";

  // Phone / email / address. Shown inside the left column on desktop (1024px+)
  // and after the form on anything smaller.
  const contactInfo = (
    <motion.div
      custom={4}
      variants={fadeUp}
      initial="hidden"
      animate={leftInView ? "visible" : "hidden"}
      className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-nowrap sm:items-start sm:gap-5"
    >
      <div className="flex shrink-0 items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white">
          <IoCallOutline size={15} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-black">
            Query
          </p>
          <a
            href={PHONE_HREF}
            className="mt-0.5 block whitespace-nowrap text-xs font-medium text-black/85 transition-colors hover:text-[#0A84FF] hover:underline"
          >
            {PHONE_DISPLAY}
          </a>
        </div>
      </div>

      <div className="flex shrink-0 items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white">
          <IoMailOutline size={15} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-black">
            Email
          </p>
          <a
            href={`mailto:${INFO_EMAIL}`}
            className="mt-0.5 block whitespace-nowrap text-xs font-medium text-black/85 transition-colors hover:text-[#0A84FF] hover:underline"
          >
            {INFO_EMAIL}
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="block whitespace-nowrap text-xs font-medium text-black/85 transition-colors hover:text-[#0A84FF] hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>

      <div className="flex min-w-0 items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white">
          <IoLocationOutline size={15} />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-black">
            Address
          </p>
          <a
            href={MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 block text-xs leading-snug font-medium text-black/85 transition-colors hover:text-[#0A84FF] hover:underline"
          >
            {ADDRESS}
          </a>
        </div>
      </div>
    </motion.div>
  );

  return (
    <section
      id="contact"
      className="relative overflow-hidden bg-[#F5F5EF] text-black"
    >
      <ContactRibbon />

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-16 sm:px-10 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-10 min-[700px]:grid-cols-2 min-[700px]:gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
          <div
            ref={leftRef}
            className="flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <motion.div
                custom={0}
                variants={fadeUp}
                initial="hidden"
                animate={leftInView ? "visible" : "hidden"}
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-3.5 py-1"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0A84FF] text-[9px] text-white">
                  ★
                </span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-black">
                  Support &amp; Consultation
                </span>
              </motion.div>

              <motion.h1
                custom={1}
                variants={fadeUp}
                initial="hidden"
                animate={leftInView ? "visible" : "hidden"}
                className="font-[family-name:var(--font-serif)] text-4xl font-normal leading-[1.06] tracking-tight text-black sm:text-5xl min-[700px]:text-[clamp(1.75rem,3.6vw,2.5rem)] lg:text-[3.4rem]"
              >
                Unlock Your{" "}
                <span className="text-[#0A84FF]">Global Potential</span>
              </motion.h1>

              <motion.p
                custom={2}
                variants={fadeUp}
                initial="hidden"
                animate={leftInView ? "visible" : "hidden"}
                className="max-w-lg text-sm leading-relaxed text-black/80"
              >
                Ready to take the next step in your career? Our dedicated
                career consultants guide you into verified international
                roles.
              </motion.p>
            </div>

            {/* Centered and wider below 700px, left-aligned beside the form from 700px */}
            <motion.div
              custom={3}
              variants={fadeUp}
              initial="hidden"
              animate={leftInView ? "visible" : "hidden"}
              className="mx-auto w-full max-w-[440px] min-[700px]:mx-0 min-[700px]:max-w-[360px]"
            >
              <Image
                src={contactTeam}
                alt="JobsAbroad global talent community"
                className="h-auto w-full object-contain mix-blend-multiply"
                priority
              />
            </motion.div>

            {/* Desktop only: contact details stay under the image */}
            <div className="hidden lg:block">{contactInfo}</div>
          </div>

          <motion.div
            ref={rightRef}
            custom={0}
            variants={fadeIn}
            initial="hidden"
            animate={rightInView ? "visible" : "hidden"}
            className="rounded-[28px] border border-black/15 bg-white/90 p-6 sm:p-8 min-[700px]:rounded-[24px] min-[700px]:p-5 lg:rounded-[28px] lg:p-9"
          >
            <motion.h2
              custom={1}
              variants={fadeIn}
              initial="hidden"
              animate={rightInView ? "visible" : "hidden"}
              className="font-[family-name:var(--font-serif)] text-2xl font-normal text-black sm:text-3xl min-[700px]:text-2xl lg:text-3xl"
            >
              Get in Touch
            </motion.h2>
            <motion.p
              custom={2}
              variants={fadeIn}
              initial="hidden"
              animate={rightInView ? "visible" : "hidden"}
              className="mt-1 mb-5 text-xs text-black/65 sm:text-sm min-[700px]:text-xs lg:text-sm"
            >
              Fill out the form below and your consultant will reach out
              shortly.
            </motion.p>

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="space-y-3.5 sm:space-y-4 min-[700px]:space-y-3 lg:space-y-4"
            >
              <motion.div
                custom={3}
                variants={fadeIn}
                initial="hidden"
                animate={rightInView ? "visible" : "hidden"}
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 min-[700px]:grid-cols-1 min-[700px]:gap-3 lg:grid-cols-2 lg:gap-3.5"
              >
                <div className="space-y-1">
                  <label className={labelClass}>Full Name *</label>
                  <input
                    type="text"
                    name="from_name"
                    placeholder="Full Name"
                    value={formData.from_name}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Email Address *</label>
                  <input
                    type="email"
                    name="from_email"
                    placeholder="Email"
                    value={formData.from_email}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
              </motion.div>

              <motion.div
                custom={4}
                variants={fadeIn}
                initial="hidden"
                animate={rightInView ? "visible" : "hidden"}
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 min-[700px]:grid-cols-1 min-[700px]:gap-3 lg:grid-cols-2 lg:gap-3.5"
              >
                <div className="space-y-1">
                  <label className={labelClass}>Phone Number</label>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="+1 437 000 0000"
                    value={formData.phone}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Subject *</label>
                  <input
                    type="text"
                    name="subject"
                    placeholder="What is this regarding?"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
              </motion.div>

              <motion.div
                custom={5}
                variants={fadeIn}
                initial="hidden"
                animate={rightInView ? "visible" : "hidden"}
                className="space-y-1"
              >
                <label className={labelClass}>Your Message *</label>
                <textarea
                  rows="3"
                  name="message"
                  placeholder="How can we help?"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  className={`${inputClass} resize-none`}
                />
              </motion.div>

              <AnimatePresence>
                {status === "success" && (
                  <motion.p
                    key="success"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.3 }}
                    className="text-xs font-semibold text-green-700 sm:text-sm"
                  >
                    Message sent! We&apos;ll get back to you soon.
                  </motion.p>
                )}
                {status === "error" && (
                  <motion.p
                    key="error"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.3 }}
                    className="text-xs font-semibold text-red-600 sm:text-sm"
                  >
                    Something went wrong. Please try again.
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.button
                custom={6}
                variants={fadeIn}
                initial="hidden"
                animate={rightInView ? "visible" : "hidden"}
                type="submit"
                disabled={status === "sending"}
                className="group mt-1 flex w-full cursor-pointer items-center justify-between gap-6 rounded-full bg-[#0A84FF] px-6 py-3 text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto min-[700px]:px-5 min-[700px]:py-2.5 lg:px-6 lg:py-3"
              >
                <span className="text-sm font-semibold min-[700px]:text-xs lg:text-sm">
                  {status === "sending" ? "Sending…" : "Send Message"}
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5EF] text-black transition-transform group-hover:rotate-45">
                  <FiArrowUpRight size={15} />
                </span>
              </motion.button>
            </form>
          </motion.div>
        </div>

        {/* Below 1024px: contact details come after the form */}
        <div className="mt-8 lg:hidden">{contactInfo}</div>
      </div>
    </section>
  );
};

export default Contact;