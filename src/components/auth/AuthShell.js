"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { IoEyeOffOutline, IoEyeOutline, IoShieldCheckmarkOutline } from "react-icons/io5";
import { FiArrowRight } from "react-icons/fi";
import logo from "@/images/mainlogo.png";
import team from "@/images/login-team.png";

const ease = [0.22, 1, 0.36, 1];
const offers = [
    "A dedicated 1:1 career consultant, just for you",
    "We search and apply for jobs on your behalf",
    "Direct referrals that lead to real interview calls",
    "100% money-back guarantee if we don't deliver",
];
const googlePaths = [
    ["#4285F4", "M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"],
    ["#34A853", "M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"],
    ["#FBBC05", "M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"],
    ["#EA4335", "M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"],
];

export const Item = ({ i = 0, step = 0.08, children, ...props }) => (
    <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.52, delay: i * step, ease }}
        {...props}
    >
        {children}
    </motion.div>
);

export const AuthSpinner = () => (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#FCFCFA]">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-[#0A84FF]" />
    </div>
);

export function Field({ label, icon: Icon, hint, action, type, ...input }) {
    const [show, setShow] = useState(false);
    const isPassword = type === "password";
    const Eye = show ? IoEyeOutline : IoEyeOffOutline;
    return (
        <>
            <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-[11px] font-bold tracking-wider text-black uppercase">{label}</label>
                {action}
            </div>
            <div className="flex items-center gap-3 rounded-full border border-black/15 bg-white px-4 py-2.5 transition-colors focus-within:border-[#0A84FF]">
                <Icon className="shrink-0 text-black/40" size={17} />
                <input {...input} type={isPassword && show ? "text" : type} className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40" />
                {isPassword && (
                    <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="cursor-pointer text-black/40 transition-colors hover:text-black">
                        <Eye size={17} />
                    </button>
                )}
            </div>
            {hint && <p className="mt-1 pl-5 text-[11px] text-black/50">{hint}</p>}
        </>
    );
}

export const SubmitButton = ({ loading, busy = "Please wait...", children }) => (
    <button type="submit" disabled={loading} className="group flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#0A84FF] py-3 text-[13px] font-semibold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60">
        {loading ? busy : children}
        {!loading && <FiArrowRight size={18} className="transition-transform group-hover:translate-x-1" />}
    </button>
);

export const Google = ({ i, step, onClick, disabled, children }) => (
    <>
        <Item i={i} step={step} className="flex items-center gap-3">
            <div className="h-px flex-1 bg-black/15" />
            <span className="text-xs whitespace-nowrap text-black/50">or continue with</span>
            <div className="h-px flex-1 bg-black/15" />
        </Item>
        <Item i={i + 1} step={step}>
            <button type="button" onClick={onClick} disabled={disabled} className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-black/15 bg-white py-3 transition-colors hover:bg-black/5 disabled:opacity-50">
                <svg viewBox="0 0 24 24" width="18" height="18">
                    {googlePaths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
                </svg>
                <span className="text-[13px] font-semibold text-black">{children}</span>
            </button>
        </Item>
    </>
);

export const PrivacyNote = ({ i }) => (
    <Item i={i} className="flex items-start gap-2.5 rounded-2xl border border-black/10 bg-white/70 px-4 py-3 text-[11px] leading-relaxed text-black/65">
        <IoShieldCheckmarkOutline size={16} className="mt-0.5 shrink-0 text-[#0A84FF]" />
        <p>
            Your details stay private. We only use them to run your job search, and we protect them as carefully as we can. Read our{" "}
            <Link href="/privacy" className="font-semibold text-black underline">Privacy Policy</Link>.
        </p>
    </Item>
);

const whyAside = {
    label: "Why JobsAbroad",
    lines: ["You study.", "We handle the job hunt."],
    text: "JobsAbroad pairs you with a real career consultant who finds and applies to international jobs for you, every day, until an interview call is in your hands.",
    body: (
        <ul className="mt-4 space-y-2">
            {offers.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]">
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                            <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </span>
                    <span className="text-black/85">{item}</span>
                </li>
            ))}
        </ul>
    ),
};

const Badge = ({ children, bg = "bg-white" }) => (
    <span className={`inline-flex w-fit items-center gap-2 rounded-full border border-black/15 ${bg} px-3 py-1 text-[11px] font-bold tracking-wider text-black uppercase`}>
        <span className="h-2 w-2 rounded-full bg-[#0A84FF]" />
        {children}
    </span>
);

export default function AuthShell({ badge, title, accent, intro, error, message, onSubmit, step, aside = whyAside, children }) {
    return (
        <div className="relative min-h-screen w-full bg-[#FCFCFA] font-sans text-black">
            <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-6 sm:px-8 lg:px-10">
                <header>
                    <Link href="/" className="inline-block">
                        <Image src={logo} alt="Jobs Abroad" width={140} height={44} priority className="h-8 w-auto object-contain sm:h-9" />
                    </Link>
                </header>
                <main className="grid flex-1 grid-cols-1 items-center gap-8 py-5 md:grid-cols-2 md:gap-8 lg:gap-14">
                    <div className="mx-auto w-full max-w-sm">
                        <Item step={step}><Badge>{badge}</Badge></Item>
                        <Item i={1} step={step}>
                            <h1 className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.6rem,3.6vw,2.25rem)] leading-[1.08] font-normal tracking-tight text-black">
                                {title} <span className="text-[#0A84FF]">{accent}</span>
                            </h1>
                        </Item>
                        <Item i={2} step={step}>
                            <p className="mt-2.5 mb-5 text-[13px] leading-relaxed text-black/70">{intro}</p>
                        </Item>
                        {error && <Item className="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-600">{error}</Item>}
                        {message && <Item className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">{message}</Item>}
                        <form onSubmit={onSubmit} className="space-y-3">{children}</form>
                    </div>
                    <motion.aside
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.65, delay: 0.15, ease }}
                        className="mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-black/15 bg-white p-5 sm:p-6 md:max-w-none"
                    >
                        <Badge bg="bg-[#FCFCFA]">{aside.label}</Badge>
                        <h2 className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.35rem,2.6vw,1.85rem)] leading-[1.1] font-normal tracking-tight text-black">
                            {aside.lines[0]}
                            <br />
                            <span className="text-[#0A84FF]">{aside.lines[1]}</span>
                        </h2>
                        <p className="mt-2.5 text-[13px] leading-relaxed text-black/70">{aside.text}</p>
                        {aside.body}
                        <div className="mt-4 flex flex-1 items-end">
                            <Image src={team} alt="People from every profession ready to work abroad" className="h-auto w-full object-contain mix-blend-multiply" priority />
                        </div>
                    </motion.aside>
                </main>
            </div>
        </div>
    );
}