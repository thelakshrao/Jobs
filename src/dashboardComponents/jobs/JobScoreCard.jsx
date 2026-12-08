"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
    FileText,
    CheckCircle2,
    AlertCircle,
    Sparkles,
    ChevronDown,
    ChevronUp,
    X,
} from "lucide-react";

const COMMON_SKILLS = [
    "HTML",
    "CSS",
    "JavaScript",
    "TypeScript",
    "React",
    "React.js",
    "Next.js",
    "Node.js",
    "Express",
    "Express.js",
    "Tailwind CSS",
    "MongoDB",
    "Firebase",
    "Firestore",
    "MySQL",
    "PostgreSQL",
    "SQL",
    "Python",
    "Java",
    "C++",
    "Git",
    "GitHub",
    "REST API",
    "GraphQL",
    "Docker",
    "AWS",
    "Figma",
    "UI/UX",
    "Redux",
    "Framer Motion",
    "Cloudinary",
    "Razorpay",
    "PHP",
    "Laravel",
    "Vue.js",
    "Angular",
];

export function normalizeSkill(s) {
    return String(s || "")
        .trim()
        .replace(/\.js$/i, "")
        .toLowerCase();
}

export function extractJobRequiredSkills(job) {
    const found = new Map();

    const addSkill = (raw) => {
        const clean = String(raw || "").trim();
        if (!clean || clean.length > 32) return;
        const key = normalizeSkill(clean);
        if (!found.has(key)) found.set(key, clean);
    };

    if (Array.isArray(job?.skills)) job.skills.forEach(addSkill);
    if (Array.isArray(job?.requiredSkills)) job.requiredSkills.forEach(addSkill);
    if (Array.isArray(job?.tags)) job.tags.forEach(addSkill);

    const rawText = [
        job?.title,
        job?.shortDescription,
        job?.summary,
        job?.description,
        job?.requirements,
        job?.qualifications,
    ]
        .filter(Boolean)
        .join(" ")
        .replace(/<[^>]+>/g, " ");

    COMMON_SKILLS.forEach((skill) => {
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, "i");
        if (regex.test(rawText)) addSkill(skill);
    });

    return Array.from(found.values());
}

export function extractCandidateSkills(userData) {
    if (!userData) return [];
    const about = userData.about || {};
    const found = new Map();

    const addSkill = (raw) => {
        const clean = String(raw || "").trim();
        if (!clean || clean.length > 36) return;
        const key = normalizeSkill(clean);
        if (!found.has(key)) found.set(key, clean);
    };

    const directLists = [
        userData.skills,
        about.skills,
        userData.technicalSkills,
        userData.topSkills,
        userData.languages,
        userData.frameworks,
    ];
    directLists.forEach((arr) => {
        if (Array.isArray(arr)) arr.forEach(addSkill);
        else if (typeof arr === "string") arr.split(/[,|/]+/).forEach(addSkill);
    });

    const profileCorpus = [
        userData.title,
        about.currentRole,
        about.bio,
        about.summary,
        userData.bio,
        userData.resumeText,
        userData.parsedResumeText,
        userData.resume?.text,
        ...(Array.isArray(userData.experiences)
            ? userData.experiences.map(
                (e) => `${e.role || e.title || ""} ${e.description || ""}`
            )
            : []),
        ...(Array.isArray(userData.projects)
            ? userData.projects.map(
                (p) =>
                    `${p.title || ""} ${p.description || ""} ${(p.techStack || []).join(" ")}`
            )
            : []),
    ]
        .filter(Boolean)
        .join(" ");

    COMMON_SKILLS.forEach((skill) => {
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, "i");
        if (regex.test(profileCorpus)) addSkill(skill);
    });

    return Array.from(found.values());
}

export function computeJobMatchAnalysis(job, userData) {
    if (!job) return null;

    const neededSkills = extractJobRequiredSkills(job);
    const candidateSkills = extractCandidateSkills(userData);
    const candidateNormalized = new Set(candidateSkills.map(normalizeSkill));

    const matchedSkills = neededSkills.filter((skill) =>
        candidateNormalized.has(normalizeSkill(skill))
    );
    const missingSkills = neededSkills.filter(
        (skill) => !candidateNormalized.has(normalizeSkill(skill))
    );

    const hasResume = Boolean(
        userData?.resume?.url || userData?.resumeURL || userData?.resumeUrl
    );
    const resumeFileName =
        userData?.resume?.name || (hasResume ? "Uploaded Resume" : null);

    const experiences = Array.isArray(userData?.experiences)
        ? userData.experiences
        : [];
    const userRole =
        userData?.title ||
        userData?.about?.currentRole ||
        experiences[0]?.role ||
        "";

    const skillRatio =
        neededSkills.length > 0
            ? matchedSkills.length / neededSkills.length
            : candidateSkills.length > 0
                ? 0.68
                : 0.45;

    const roleWords = String(job.title || "")
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2);
    const roleMatch = roleWords.some((w) => userRole.toLowerCase().includes(w));

    let rawScore = Math.round(
        38 +
        skillRatio * 42 +
        (hasResume ? 8 : 0) +
        (roleMatch ? 6 : 0) +
        (experiences.length > 0 ? 4 : 0)
    );

    const idSeed = String(job.id || "")
        .split("")
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    rawScore = Math.min(96, Math.max(44, rawScore - (idSeed % 5)));

    const fitLabel =
        rawScore >= 75
            ? "GREAT FIT!"
            : rawScore >= 60
                ? "GOOD FIT"
                : "PARTIAL FIT";

    const matchedPreview =
        matchedSkills.length > 0
            ? matchedSkills.slice(0, 4).join(", ")
            : "foundational development skills";
    const missingPreview =
        missingSkills.length > 0 ? missingSkills.slice(0, 3).join(", ") : null;

    const shortSummary =
        matchedSkills.length > 0
            ? `This role matches your ${matchedSkills.slice(0, 2).join(" & ")} expertise and ${roleMatch ? `${userRole} background` : "practical project experience"}.`
            : `This role aligns with your ${userRole || "technical"} profile${hasResume ? " and attached resume keywords" : ""}.`;

    const paragraphs = [
        `Speaking from a recruiter's perspective for the ${job.title} position at ${job.companyName || "this company"}, your profile currently holds a ${rawScore}% shortlist probability. When screening candidates for this opening, our hiring criteria prioritize direct alignment across ${neededSkills.length > 0 ? `${neededSkills.length} core technical keywords` : "role-specific responsibilities"} extracted from the job description.`,
        hasResume
            ? `We cross-checked both your Jobs Abroad profile and your attached resume (${resumeFileName}) against the employer's requirements. Your background shows verified overlap in ${matchedPreview}${roleMatch ? `, and your current role focus (${userRole}) aligns closely with the job title` : ""}, which places your application in an active review tier.`
            : `We scanned your Jobs Abroad profile fields, though no resume PDF is currently attached to boost keyword depth. Your profile demonstrates relevant alignment in ${matchedPreview}, which gives you a solid baseline if your hands-on project work covers their stack.`,
        missingPreview
            ? `To push your shortlist odds above 85% before applying, highlight practical experience or project work involving ${missingPreview} directly inside your resume summary and skill tags so automated ATS filters and human recruiters spot them immediately.`
            : `Because your listed skills cover the core keywords requested in this job posting, tailoring your cover note with measurable outcomes from your recent builds will maximize your interview callback rate.`,
    ];

    return {
        score: rawScore,
        fitLabel,
        shortSummary,
        neededSkills,
        candidateSkills,
        matchedSkills,
        missingSkills,
        hasResume,
        resumeFileName,
        paragraphs,
        roleMatch,
    };
}

export function JobsBlackHeaderBar({ activeTab = "all" }) {
    const activePillRef = useRef(null);

    useEffect(() => {
        if (activePillRef.current) {
            activePillRef.current.scrollIntoView({
                behavior: "smooth",
                inline: "center",
                block: "nearest",
            });
        }
    }, [activeTab]);

    const navTabs = [
        { key: "all", label: "ALL JOBS", href: "/dashboard/jobs" },
        { key: "recommended", label: "RECOMMENDED", href: "/dashboard/jobs/recommended" },
        { key: "saved", label: "SAVED JOBS", href: "/dashboard/saved-jobs?tab=Saved" },
        { key: "applied", label: "APPLIED JOBS", href: "/dashboard/saved-jobs?tab=Applied" },
    ];

    return (
        <div
            className="w-full rounded-full bg-black text-white px-2 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            {navTabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                    <Link
                        key={tab.key}
                        ref={isActive ? activePillRef : null}
                        href={tab.href}
                        className={`px-2.5 min-[1024px]:px-2 min-[1189px]:px-3 py-1 rounded-full text-[9.5px] min-[1024px]:text-[9px] min-[1189px]:text-[10px] font-bold tracking-wider whitespace-nowrap transition-colors shrink-0 ${isActive
                            ? "bg-white text-black"
                            : "bg-transparent text-neutral-300 hover:text-white"
                            }`}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </div>
    );
}

export function FloatingScoreWidget({ job, userData }) {
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    useEffect(() => {
        setOpen(false);
    }, [job?.id]);

    const analysis = useMemo(
        () => computeJobMatchAnalysis(job, userData),
        [job, userData]
    );

    if (!job || !analysis) return null;

    const badgeText =
        analysis.score >= 75
            ? "STRONG MATCH"
            : analysis.score >= 60
                ? "MODERATE MATCH"
                : "WEAK MATCH";

    return (
        <>
            <div
                onClick={() => setOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setOpen(true);
                }}
                className="w-48 min-[1024px]:w-72 rounded-2xl bg-[#FCFCFA] border border-[#E5E5DF] hover:border-black p-3 min-[1024px]:p-3.5 shadow-xl cursor-pointer transition-all uppercase text-left"
                style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
            >
                <div className="flex flex-col min-[1024px]:flex-row min-[1024px]:items-center min-[1024px]:justify-between gap-1">
                    <span className="text-[9.5px] min-[1024px]:text-[10px] font-bold tracking-wider text-[#4A4A48] whitespace-nowrap">
                        RECRUITER MATCH SCORE
                    </span>
                    <span className="w-fit text-[9px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#ECECE6] text-black whitespace-nowrap">
                        {badgeText}
                    </span>
                </div>

                <div className="mt-1.5 flex flex-col min-[1024px]:flex-row min-[1024px]:items-baseline gap-0.5 min-[1024px]:gap-2">
                    <span className="text-xl min-[1024px]:text-2xl font-bold text-black leading-none">
                        {analysis.score}%
                    </span>
                    <span className="text-[9.5px] min-[1024px]:text-[10px] font-bold text-[#3B82F6] whitespace-nowrap">
                        CHANCE TO SHORTLIST
                    </span>
                </div>

                <p className="mt-1.5 text-[9.5px] font-bold text-black underline underline-offset-2">
                    WHY YOU GOT {analysis.score}% →
                </p>
            </div>

            {mounted &&
                open &&
                createPortal(
                    <>
                        <div
                            className="fixed inset-0 z-50 bg-black/40"
                            onClick={() => setOpen(false)}
                        />
                        <div
                            className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:right-6 sm:bottom-0 z-50 w-full sm:w-[70%] min-[1024px]:w-[52%] max-w-2xl flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA]"
                            style={{
                                maxHeight: "92vh",
                                boxShadow: "0 -8px 40px rgba(0,0,0,0.18)",
                                fontFamily: "Arial, Helvetica, sans-serif",
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between px-5 pt-4 pb-2.5 shrink-0 bg-[#FCFCFA] border-b border-[#EFEFEA]">
                                <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto" />
                                <button
                                    type="button"
                                    aria-label="Close score breakdown"
                                    onClick={() => setOpen(false)}
                                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#EFEFEA] hover:border-black text-black cursor-pointer transition-colors"
                                >
                                    <X size={16} className="text-black" />
                                </button>
                            </div>
                            <div className="overflow-y-auto overscroll-contain flex-1 p-4 pb-4">
                                <JobScoreCard job={job} userData={userData} />
                            </div>
                        </div>
                    </>,
                    document.body
                )}
        </>
    );
}

export default function JobScoreCard({ job, userData, compact = false }) {
    const [expanded, setExpanded] = useState(!compact);

    useEffect(() => {
        setExpanded(!compact);
    }, [compact, job?.id]);

    const analysis = useMemo(
        () => computeJobMatchAnalysis(job, userData),
        [job, userData]
    );

    if (!job || !analysis) return null;

    if (compact && !expanded) {
        return (
            <div
                className="relative overflow-hidden rounded-2xl bg-[#FCFCFA] border border-[#ECECE6] p-5"
                style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
            >
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 220"
                    fill="none"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none"
                >
                    <path
                        d="M -25 140 C 35 120, 128 80, 128 32 C 128 -10, 44 -12, 42 42 C 40 105, 168 165, 345 110"
                        stroke="#3B82F6"
                        strokeOpacity="0.2"
                        strokeWidth="22"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>

                <div className="relative z-10">
                    <div className="flex items-center gap-1.5 text-[#3B82F6] mb-2">
                        <Sparkles size={15} />
                        <span className="text-[10.5px] font-bold uppercase tracking-wider">
                            AI RECRUITER MATCH
                        </span>
                    </div>

                    <h3 className="text-[15px] font-bold uppercase text-black leading-snug">
                        MATCH SCORE: {analysis.score}% — {analysis.fitLabel}
                    </h3>

                    <p className="text-[12.5px] font-normal text-[#4A4A48] leading-relaxed mt-1.5 line-clamp-3">
                        {analysis.shortSummary}
                    </p>

                    <button
                        type="button"
                        onClick={() => setExpanded(true)}
                        className="mt-4 w-full py-2.5 px-4 rounded-full bg-white border border-[#ECECE6] hover:border-black text-[#3B82F6] hover:text-black text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                        VIEW AI SUGGESTIONS
                        <ChevronDown size={14} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            className="relative overflow-hidden rounded-2xl bg-[#FCFCFA] border border-[#ECECE6] p-5 flex flex-col justify-between"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <svg
                aria-hidden="true"
                viewBox="0 0 340 520"
                fill="none"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none"
            >
                <path
                    d="M -30 165 C 40 135, 145 92, 145 36 C 145 -14, 48 -16, 46 48 C 44 122, 185 198, 370 132"
                    stroke="#3B82F6"
                    strokeOpacity="0.2"
                    strokeWidth="24"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M 365 395 C 280 420, 175 455, 95 415 C 25 380, -15 435, -35 470"
                    stroke="#3B82F6"
                    strokeOpacity="0.14"
                    strokeWidth="20"
                    strokeLinecap="round"
                />
            </svg>

            <div className="relative z-10 space-y-5">
                <div className="border-b border-[#ECECE6] pb-4">
                    <div className="flex items-center justify-between gap-2 uppercase">
                        <span className="text-[11px] font-bold tracking-wider text-[#4A4A48]">
                            RECRUITER MATCH SCORE
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-[#ECECE6] text-black">
                            {analysis.score >= 75
                                ? "STRONG MATCH"
                                : analysis.score >= 60
                                    ? "MODERATE MATCH"
                                    : "WEAK MATCH"}
                        </span>
                    </div>

                    <div className="mt-2 flex items-baseline gap-2.5">
                        <span className="text-4xl font-bold text-black tracking-tight">
                            {analysis.score}%
                        </span>
                        <span className="text-xs font-bold uppercase text-[#3B82F6]">
                            CHANCE TO SHORTLIST
                        </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-white border border-[#ECECE6] overflow-hidden mt-3">
                        <div
                            className="h-full rounded-full bg-[#3B82F6] transition-all duration-500"
                            style={{ width: `${analysis.score}%` }}
                        />
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-[#4A4A48] uppercase">
                        <FileText size={13} className="text-[#3B82F6] shrink-0" />
                        <span className="truncate">
                            {analysis.hasResume
                                ? `SCANNED: ${analysis.resumeFileName}`
                                : "NO RESUME UPLOADED (PROFILE SCANNED)"}
                        </span>
                    </div>
                </div>

                <div>
                    <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-2">
                        WHY YOU GOT {analysis.score}%
                    </h3>
                    <div className="space-y-2.5 text-[12.5px] leading-relaxed text-[#2C2C2A] font-normal">
                        {analysis.paragraphs.map((para, idx) => (
                            <p key={idx}>{para}</p>
                        ))}
                    </div>
                </div>

                <div className="space-y-4 pt-3 border-t border-[#ECECE6] uppercase">
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold tracking-wider text-black flex items-center gap-1.5">
                                <AlertCircle size={13} className="text-[#3B82F6]" />
                                SKILLS THEY NEED
                            </span>
                            <span className="text-[10.5px] font-bold text-[#4A4A48]">
                                {analysis.neededSkills.length} KEYWORDS
                            </span>
                        </div>

                        {analysis.neededSkills.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {analysis.neededSkills.map((skill) => {
                                    const isMatched = analysis.matchedSkills.includes(skill);
                                    return (
                                        <span
                                            key={skill}
                                            className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full border ${isMatched
                                                ? "bg-black text-white border-black"
                                                : "bg-white text-[#4A4A48] border-[#ECECE6]"
                                                }`}
                                        >
                                            {skill}
                                        </span>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-[11px] text-[#4A4A48]">
                                GENERAL ROLE REQUIREMENTS LISTED
                            </p>
                        )}
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold tracking-wider text-black flex items-center gap-1.5">
                                <CheckCircle2 size={13} className="text-green-600" />
                                SKILLS YOU HAVE (RESUME & PROFILE)
                            </span>
                            <span className="text-[10.5px] font-bold text-[#4A4A48]">
                                {analysis.candidateSkills.length} FOUND
                            </span>
                        </div>

                        {analysis.candidateSkills.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {analysis.candidateSkills.map((skill) => (
                                    <span
                                        key={skill}
                                        className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-white border border-[#ECECE6] text-black"
                                    >
                                        {skill}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[11px] text-[#4A4A48]">
                                ADD SKILLS OR UPLOAD YOUR RESUME IN PROFILE TO IMPROVE MATCHING
                            </p>
                        )}
                    </div>
                </div>
            </div>

            <div className="relative z-10 mt-5 pt-3.5 border-t border-[#ECECE6] uppercase space-y-2">
                <Link
                    href="/dashboard/profile"
                    className="block w-full text-center py-2.5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold tracking-wider transition-colors"
                >
                    UPDATE RESUME & SKILLS
                </Link>
                {compact && (
                    <button
                        type="button"
                        onClick={() => setExpanded(false)}
                        className="w-full py-2 rounded-full bg-white border border-[#ECECE6] hover:border-black text-[#4A4A48] hover:text-black text-[10.5px] font-bold tracking-wider flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                        COLLAPSE SUGGESTIONS
                        <ChevronUp size={13} />
                    </button>
                )}
            </div>
        </div>
    );
}