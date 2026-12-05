"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import emailjs from "@emailjs/browser";
import empHero1 from "@/images/EMPhero1.jpg";

const EMAILJS_SERVICE_ID = "service_3giimhf";
const EMAILJS_TEMPLATE_ID = "template_epgoa86";
const EMAILJS_PUBLIC_KEY = "UHzBWCtmnhUoZASXL";

const initialForm = {
    from_name: "",
    from_email: "",
    company: "",
    phone: "",
    subject: "",
    message: "",
};

/* text is a little smaller while the form sits beside the picture (700-1023px) */
const inputClass =
    "w-full bg-[#F5F5EF] border border-transparent rounded-xl px-4 py-3 text-[13.5px] min-[700px]:px-3.5 min-[700px]:py-2.5 min-[700px]:text-[12.5px] lg:px-4 lg:py-3 lg:text-[13.5px] text-[#141414] placeholder:text-[#141414]/40 outline-none focus:bg-white focus:border-[#3B82F6] transition-all duration-200";
const labelClass =
    "block text-[12.5px] min-[700px]:text-[12px] lg:text-[12.5px] font-semibold text-[#141414] mb-1.5";

/* two columns when the form has the full width (640-699px) or lots of room
   (1024px+); one column while it shares the row with the picture */
const fieldRow =
    "grid grid-cols-1 sm:grid-cols-2 min-[700px]:grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 min-[700px]:gap-3.5 lg:gap-5";

export default function EmployerContact() {
    const [formData, setFormData] = useState(initialForm);
    const [status, setStatus] = useState("idle");

    useEffect(() => {
        if (status !== "success") return;
        const timer = setTimeout(() => setStatus("idle"), 5000);
        return () => clearTimeout(timer);
    }, [status]);

    const handleChange = (e) => {
        setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const { from_name, from_email, company, phone, subject, message } =
            formData;
        if (!from_name || !from_email || !subject || !message) return;
        setStatus("sending");
        try {
            await emailjs.send(
                EMAILJS_SERVICE_ID,
                EMAILJS_TEMPLATE_ID,
                {
                    from_name,
                    from_email,
                    phone: phone || "Not provided",
                    subject,
                    message,
                    sender_type: "Employer",
                    source: company
                        ? `Website — For Employers page · Company: ${company}`
                        : "Website — For Employers page",
                },
                EMAILJS_PUBLIC_KEY
            );
            setStatus("success");
            setFormData(initialForm);
        } catch (err) {
            console.error("EmailJS error:", err);
            setStatus("error");
        }
    };

    return (
        <section
            id="contact"
            className="relative w-full bg-[#F5F5EF] text-[#141414] py-8 md:py-12 px-5 sm:px-10 md:px-14"
            style={{ fontFamily: "'Sora', sans-serif" }}
        >
            <link
                href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&display=swap"
                rel="stylesheet"
            />

            <div className="max-w-6xl mx-auto">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7 md:mb-8">
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                        className="text-[clamp(36px,5.5vw,60px)] leading-[1.05] font-bold tracking-tight text-[#141414] m-0"
                    >
                        Contact{" "}
                        <span className="italic font-normal text-[#3B82F6]">Us</span>
                    </motion.h2>

                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                        className="text-[13.5px] sm:text-[14.5px] leading-relaxed text-[#141414]/65 max-w-sm md:text-right m-0"
                    >
                        Tell us about your hiring needs or urgent staffing goals, and our
                        team will connect with you within 24 hours.
                    </motion.p>
                </div>

                {/* below 700px: stacked. 700px and up: form on the left, picture on the right */}
                <div className="grid grid-cols-1 min-[700px]:grid-cols-12 gap-5 min-[700px]:gap-4 lg:gap-6 items-stretch">
                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                        className="min-[700px]:col-span-8 bg-white rounded-[28px] min-[700px]:rounded-3xl lg:rounded-[28px] p-6 sm:p-8 min-[700px]:p-5 lg:p-9 border border-black/[0.06] shadow-[0_6px_28px_rgba(0,0,0,0.03)]"
                    >
                        <form
                            onSubmit={handleSubmit}
                            className="space-y-4 sm:space-y-5 min-[700px]:space-y-3.5 lg:space-y-5"
                        >
                            <div className={fieldRow}>
                                <div>
                                    <label className={labelClass}>Name</label>
                                    <input
                                        type="text"
                                        name="from_name"
                                        placeholder="Your full name"
                                        value={formData.from_name}
                                        onChange={handleChange}
                                        required
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Email</label>
                                    <input
                                        type="email"
                                        name="from_email"
                                        placeholder="you@company.com"
                                        value={formData.from_email}
                                        onChange={handleChange}
                                        required
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div className={fieldRow}>
                                <div>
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
                                <div>
                                    <label className={labelClass}>Company Name</label>
                                    <input
                                        type="text"
                                        name="company"
                                        placeholder="Your company"
                                        value={formData.company}
                                        onChange={handleChange}
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={labelClass}>Subject</label>
                                <input
                                    type="text"
                                    name="subject"
                                    placeholder="Urgent hiring, bulk staffing, or general query"
                                    value={formData.subject}
                                    onChange={handleChange}
                                    required
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label className={labelClass}>Message / Hiring Details</label>
                                <textarea
                                    rows="3"
                                    name="message"
                                    placeholder="Share the roles, team size, or timeline you are looking to hire for..."
                                    value={formData.message}
                                    onChange={handleChange}
                                    required
                                    className={`${inputClass} resize-none`}
                                />
                            </div>

                            <AnimatePresence>
                                {status === "success" && (
                                    <motion.p
                                        key="success"
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.3 }}
                                        className="text-emerald-600 text-[13px] font-medium m-0"
                                    >
                                        Message sent! Our hiring team will reach out shortly.
                                    </motion.p>
                                )}
                                {status === "error" && (
                                    <motion.p
                                        key="error"
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.3 }}
                                        className="text-red-500 text-[13px] font-medium m-0"
                                    >
                                        Something went wrong. Please try again.
                                    </motion.p>
                                )}
                            </AnimatePresence>

                            <div className="pt-1">
                                <button
                                    type="submit"
                                    disabled={status === "sending"}
                                    className="inline-flex items-center bg-transparent border-none p-0 cursor-pointer group disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    <span className="px-7 py-3.5 min-[700px]:px-6 min-[700px]:py-3 min-[700px]:text-[12.5px] lg:px-7 lg:py-3.5 lg:text-[13.5px] rounded-full bg-[#3B82F6] group-hover:bg-[#141414] text-white text-[13.5px] font-semibold tracking-wide transition-colors duration-200">
                                        {status === "sending" ? "Sending..." : "Send Message"}
                                    </span>
                                    <span className="-ml-1.5 w-11 h-11 min-[700px]:w-10 min-[700px]:h-10 lg:w-11 lg:h-11 rounded-full bg-[#3B82F6] group-hover:bg-[#141414] text-white flex items-center justify-center border-2 border-white transition-all duration-200">
                                        <ArrowUpRight
                                            size={17}
                                            strokeWidth={2.3}
                                            className="transition-transform duration-200 group-hover:rotate-45"
                                        />
                                    </span>
                                </button>
                            </div>
                        </form>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.8, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                        className="min-[700px]:col-span-4 relative min-h-[300px] min-[700px]:min-h-full rounded-[28px] min-[700px]:rounded-3xl lg:rounded-[28px] overflow-hidden bg-[#141414] shadow-[0_8px_28px_rgba(0,0,0,0.06)]"
                    >
                        <Image
                            src={empHero1}
                            alt="Jobs Abroad Employer Support"
                            fill
                            sizes="(min-width: 1024px) 33vw, (min-width: 700px) 33vw, 100vw"
                            className="object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/35" />

                        <div className="relative z-10 p-5 sm:p-6 min-[700px]:p-3.5 lg:p-6 flex justify-end">
                            <span className="px-4 py-1.5 min-[700px]:px-3 min-[700px]:py-1 min-[700px]:text-[11px] lg:px-4 lg:py-1.5 lg:text-[12px] rounded-full border border-white/60 bg-black/20 backdrop-blur-md text-white text-[12px] font-medium tracking-wide">
                                Your Hiring Partner
                            </span>
                        </div>
                    </motion.div>
                </div>
            </div>
        </section>
    );
}