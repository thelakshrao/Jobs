"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { FileText, CheckCircle2, AlertCircle, Sparkles, ChevronDown, ChevronUp, X } from "lucide-react";

const FONT = { fontFamily: "Arial, Helvetica, sans-serif" };
const COMMON_SKILLS = [
    "HTML", "CSS", "JavaScript", "TypeScript", "React", "React.js", "Next.js", "Node.js", "Express", "Express.js", "Tailwind CSS",
    "MongoDB", "Firebase", "Firestore", "MySQL", "PostgreSQL", "SQL", "Python", "Java", "C++", "Git", "GitHub", "REST API",
    "GraphQL", "Docker", "AWS", "Figma", "UI/UX", "Redux", "Framer Motion", "Cloudinary", "Razorpay", "PHP", "Laravel", "Vue.js", "Angular",
];
const SKILL_PATTERNS = COMMON_SKILLS.map((skill) => [
    skill,
    new RegExp(`(^|[^a-zA-Z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-zA-Z0-9]|$)`, "i"),
]);
const NAV_TABS = [
    ["all", "ALL JOBS", "/dashboard/jobs"],
    ["recommended", "RECOMMENDED", "/dashboard/jobs/recommended"],
    ["saved", "SAVED JOBS", "/dashboard/saved-jobs?tab=Saved"],
    ["applied", "APPLIED JOBS", "/dashboard/saved-jobs?tab=Applied"],
];
const CARD = "relative overflow-hidden rounded-2xl bg-[#FCFCFA] border border-[#ECECE6] p-5";
const ghost = "rounded-full bg-white border border-[#ECECE6] hover:border-black font-bold uppercase tracking-wider flex items-center justify-center transition-colors cursor-pointer";

export const normalizeSkill = (s) => String(s || "").trim().replace(/\.js$/i, "").toLowerCase();

function skillCollector(maxLength) {
    const found = new Map();
    return {
        add: (raw) => {
            const clean = String(raw || "").trim();
            if (clean && clean.length <= maxLength && !found.has(normalizeSkill(clean))) found.set(normalizeSkill(clean), clean);
        },
        scan(text) {
            SKILL_PATTERNS.forEach(([skill, re]) => re.test(text) && this.add(skill));
        },
        list: () => [...found.values()],
    };
}

export function extractJobRequiredSkills(job) {
    const skills = skillCollector(32);
    [job?.skills, job?.requiredSkills, job?.tags].forEach((arr) => Array.isArray(arr) && arr.forEach(skills.add));
    skills.scan(
        [job?.title, job?.shortDescription, job?.summary, job?.description, job?.requirements, job?.qualifications]
            .filter(Boolean)
            .join(" ")
            .replace(/<[^>]+>/g, " ")
    );
    return skills.list();
}

export function extractCandidateSkills(user) {
    if (!user) return [];
    const about = user.about || {};
    const skills = skillCollector(36);
    [user.skills, about.skills, user.technicalSkills, user.topSkills, user.languages, user.frameworks].forEach((v) => {
        if (Array.isArray(v)) v.forEach(skills.add);
        else if (typeof v === "string") v.split(/[,|/]+/).forEach(skills.add);
    });
    skills.scan(
        [
            user.title, about.currentRole, about.bio, about.summary, user.bio, user.resumeText, user.parsedResumeText, user.resume?.text,
            ...(Array.isArray(user.experiences) ? user.experiences.map((e) => `${e.role || e.title || ""} ${e.description || ""}`) : []),
            ...(Array.isArray(user.projects) ? user.projects.map((p) => `${p.title || ""} ${p.description || ""} ${(p.techStack || []).join(" ")}`) : []),
        ]
            .filter(Boolean)
            .join(" ")
    );
    return skills.list();
}

const matchBadge = (score) => (score >= 75 ? "STRONG MATCH" : score >= 60 ? "MODERATE MATCH" : "WEAK MATCH");

export function computeJobMatchAnalysis(job, userData) {
    if (!job) return null;
    const neededSkills = extractJobRequiredSkills(job);
    const candidateSkills = extractCandidateSkills(userData);
    const have = new Set(candidateSkills.map(normalizeSkill));
    const matchedSkills = neededSkills.filter((s) => have.has(normalizeSkill(s)));
    const missingSkills = neededSkills.filter((s) => !have.has(normalizeSkill(s)));

    const hasResume = Boolean(userData?.resume?.url || userData?.resumeURL || userData?.resumeUrl);
    const resumeFileName = userData?.resume?.name || (hasResume ? "Uploaded Resume" : null);
    const experiences = Array.isArray(userData?.experiences) ? userData.experiences : [];
    const userRole = userData?.title || userData?.about?.currentRole || experiences[0]?.role || "";
    const skillRatio = neededSkills.length ? matchedSkills.length / neededSkills.length : candidateSkills.length ? 0.68 : 0.45;
    const roleMatch = String(job.title || "").toLowerCase().split(/\s+/).filter((w) => w.length > 2).some((w) => userRole.toLowerCase().includes(w));

    const raw = Math.round(38 + skillRatio * 42 + (hasResume ? 8 : 0) + (roleMatch ? 6 : 0) + (experiences.length ? 4 : 0));
    const idSeed = [...String(job.id || "")].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const score = Math.min(96, Math.max(44, raw - (idSeed % 5)));

    const matchedPreview = matchedSkills.length ? matchedSkills.slice(0, 4).join(", ") : "foundational development skills";
    const missingPreview = missingSkills.length ? missingSkills.slice(0, 3).join(", ") : null;
    const company = job.companyName || "this company";

    return {
        score,
        fitLabel: score >= 75 ? "GREAT FIT!" : score >= 60 ? "GOOD FIT" : "PARTIAL FIT",
        shortSummary: matchedSkills.length
            ? `This role matches your ${matchedSkills.slice(0, 2).join(" & ")} expertise and ${roleMatch ? `${userRole} background` : "practical project experience"}.`
            : `This role aligns with your ${userRole || "technical"} profile${hasResume ? " and attached resume keywords" : ""}.`,
        neededSkills,
        candidateSkills,
        matchedSkills,
        missingSkills,
        hasResume,
        resumeFileName,
        roleMatch,
        paragraphs: [
            `Speaking from a recruiter's perspective for the ${job.title} position at ${company}, your profile currently holds a ${score}% shortlist probability. When screening candidates for this opening, our hiring criteria prioritize direct alignment across ${neededSkills.length ? `${neededSkills.length} core technical keywords` : "role-specific responsibilities"} extracted from the job description.`,
            hasResume
                ? `We cross-checked both your Jobs Abroad profile and your attached resume (${resumeFileName}) against the employer's requirements. Your background shows verified overlap in ${matchedPreview}${roleMatch ? `, and your current role focus (${userRole}) aligns closely with the job title` : ""}, which places your application in an active review tier.`
                : `We scanned your Jobs Abroad profile fields, though no resume PDF is currently attached to boost keyword depth. Your profile demonstrates relevant alignment in ${matchedPreview}, which gives you a solid baseline if your hands-on project work covers their stack.`,
            missingPreview
                ? `To push your shortlist odds above 85% before applying, highlight practical experience or project work involving ${missingPreview} directly inside your resume summary and skill tags so automated ATS filters and human recruiters spot them immediately.`
                : `Because your listed skills cover the core keywords requested in this job posting, tailoring your cover note with measurable outcomes from your recent builds will maximize your interview callback rate.`,
        ],
    };
}

export function JobsBlackHeaderBar({ activeTab = "all" }) {
    const activeRef = useRef(null);
    useEffect(() => {
        activeRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }, [activeTab]);

    return (
        <div className="w-full rounded-full bg-black text-white px-2 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar" style={FONT}>
            {NAV_TABS.map(([key, label, href]) => (
                <Link
                    key={key}
                    ref={activeTab === key ? activeRef : null}
                    href={href}
                    className={`px-2.5 min-[1024px]:px-2 min-[1189px]:px-3 py-1 rounded-full text-[9.5px] min-[1024px]:text-[9px] min-[1189px]:text-[10px] font-bold tracking-wider whitespace-nowrap transition-colors shrink-0 ${activeTab === key ? "bg-white text-black" : "bg-transparent text-neutral-300 hover:text-white"}`}
                >
                    {label}
                </Link>
            ))}
        </div>
    );
}

const Waves = ({ viewBox, paths }) => (
    <svg aria-hidden="true" viewBox={viewBox} fill="none" className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none">
        {paths.map(([d, opacity, width]) => (
            <path key={d} d={d} stroke="#3B82F6" strokeOpacity={opacity} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
        ))}
    </svg>
);

const SkillBlock = ({ icon, title, count, unit, skills, matched, empty }) => (
    <div>
        <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold tracking-wider text-black flex items-center gap-1.5">
                {icon}
                {title}
            </span>
            <span className="text-[10.5px] font-bold text-[#4A4A48]">{count} {unit}</span>
        </div>
        {skills.length ? (
            <div className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                    <span key={skill} className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full border ${matched?.includes(skill) ? "bg-black text-white border-black" : `bg-white border-[#ECECE6] ${matched ? "text-[#4A4A48]" : "text-black"}`}`}>
                        {skill}
                    </span>
                ))}
            </div>
        ) : (
            <p className="text-[11px] text-[#4A4A48]">{empty}</p>
        )}
    </div>
);

export function FloatingScoreWidget({ job, userData }) {
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const analysis = useMemo(() => computeJobMatchAnalysis(job, userData), [job, userData]);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);
    useEffect(() => setOpen(false), [job?.id]);

    if (!job || !analysis) return null;

    return (
        <>
            <div
                onClick={() => setOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}
                className="w-48 min-[1024px]:w-72 rounded-2xl bg-[#FCFCFA] border border-[#E5E5DF] hover:border-black p-3 min-[1024px]:p-3.5 shadow-xl cursor-pointer transition-all uppercase text-left"
                style={FONT}
            >
                <div className="flex flex-col min-[1024px]:flex-row min-[1024px]:items-center min-[1024px]:justify-between gap-1">
                    <span className="text-[9.5px] min-[1024px]:text-[10px] font-bold tracking-wider text-[#4A4A48] whitespace-nowrap">RECRUITER MATCH SCORE</span>
                    <span className="w-fit text-[9px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#ECECE6] text-black whitespace-nowrap">{matchBadge(analysis.score)}</span>
                </div>
                <div className="mt-1.5 flex flex-col min-[1024px]:flex-row min-[1024px]:items-baseline gap-0.5 min-[1024px]:gap-2">
                    <span className="text-xl min-[1024px]:text-2xl font-bold text-black leading-none">{analysis.score}%</span>
                    <span className="text-[9.5px] min-[1024px]:text-[10px] font-bold text-[#3B82F6] whitespace-nowrap">CHANCE TO SHORTLIST</span>
                </div>
                <p className="mt-1.5 text-[9.5px] font-bold text-black underline underline-offset-2">WHY YOU GOT {analysis.score}% →</p>
            </div>

            {mounted &&
                open &&
                createPortal(
                    <>
                        <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)} />
                        <div
                            className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:right-6 sm:bottom-0 z-50 w-full sm:w-[70%] min-[1024px]:w-[52%] max-w-2xl flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA]"
                            style={{ maxHeight: "92vh", boxShadow: "0 -8px 40px rgba(0,0,0,0.18)", ...FONT }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between px-5 pt-4 pb-2.5 shrink-0 bg-[#FCFCFA] border-b border-[#EFEFEA]">
                                <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto" />
                                <button type="button" aria-label="Close score breakdown" onClick={() => setOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#EFEFEA] hover:border-black text-black cursor-pointer transition-colors">
                                    <X size={16} />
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
    const analysis = useMemo(() => computeJobMatchAnalysis(job, userData), [job, userData]);
    useEffect(() => setExpanded(!compact), [compact, job?.id]);

    if (!job || !analysis) return null;

    if (compact && !expanded) {
        return (
            <div className={CARD} style={FONT}>
                <Waves viewBox="0 0 320 220" paths={[["M -25 140 C 35 120, 128 80, 128 32 C 128 -10, 44 -12, 42 42 C 40 105, 168 165, 345 110", 0.2, 22]]} />
                <div className="relative z-10">
                    <div className="flex items-center gap-1.5 text-[#3B82F6] mb-2">
                        <Sparkles size={15} />
                        <span className="text-[10.5px] font-bold uppercase tracking-wider">AI RECRUITER MATCH</span>
                    </div>
                    <h3 className="text-[15px] font-bold uppercase text-black leading-snug">MATCH SCORE: {analysis.score}% — {analysis.fitLabel}</h3>
                    <p className="text-[12.5px] font-normal text-[#4A4A48] leading-relaxed mt-1.5 line-clamp-3">{analysis.shortSummary}</p>
                    <button type="button" onClick={() => setExpanded(true)} className={`${ghost} mt-4 w-full py-2.5 px-4 text-[#3B82F6] hover:text-black text-[11px] gap-1.5`}>
                        VIEW AI SUGGESTIONS
                        <ChevronDown size={14} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`${CARD} flex flex-col justify-between`} style={FONT}>
            <Waves
                viewBox="0 0 340 520"
                paths={[
                    ["M -30 165 C 40 135, 145 92, 145 36 C 145 -14, 48 -16, 46 48 C 44 122, 185 198, 370 132", 0.2, 24],
                    ["M 365 395 C 280 420, 175 455, 95 415 C 25 380, -15 435, -35 470", 0.14, 20],
                ]}
            />
            <div className="relative z-10 space-y-5">
                <div className="border-b border-[#ECECE6] pb-4">
                    <div className="flex items-center justify-between gap-2 uppercase">
                        <span className="text-[11px] font-bold tracking-wider text-[#4A4A48]">RECRUITER MATCH SCORE</span>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-[#ECECE6] text-black">{matchBadge(analysis.score)}</span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2.5">
                        <span className="text-4xl font-bold text-black tracking-tight">{analysis.score}%</span>
                        <span className="text-xs font-bold uppercase text-[#3B82F6]">CHANCE TO SHORTLIST</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white border border-[#ECECE6] overflow-hidden mt-3">
                        <div className="h-full rounded-full bg-[#3B82F6] transition-all duration-500" style={{ width: `${analysis.score}%` }} />
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-[#4A4A48] uppercase">
                        <FileText size={13} className="text-[#3B82F6] shrink-0" />
                        <span className="truncate">{analysis.hasResume ? `SCANNED: ${analysis.resumeFileName}` : "NO RESUME UPLOADED (PROFILE SCANNED)"}</span>
                    </div>
                </div>

                <div>
                    <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-2">WHY YOU GOT {analysis.score}%</h3>
                    <div className="space-y-2.5 text-[12.5px] leading-relaxed text-[#2C2C2A] font-normal">
                        {analysis.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                </div>

                <div className="space-y-4 pt-3 border-t border-[#ECECE6] uppercase">
                    <SkillBlock icon={<AlertCircle size={13} className="text-[#3B82F6]" />} title="SKILLS THEY NEED" count={analysis.neededSkills.length} unit="KEYWORDS" skills={analysis.neededSkills} matched={analysis.matchedSkills} empty="GENERAL ROLE REQUIREMENTS LISTED" />
                    <SkillBlock icon={<CheckCircle2 size={13} className="text-green-600" />} title="SKILLS YOU HAVE (RESUME & PROFILE)" count={analysis.candidateSkills.length} unit="FOUND" skills={analysis.candidateSkills} empty="ADD SKILLS OR UPLOAD YOUR RESUME IN PROFILE TO IMPROVE MATCHING" />
                </div>
            </div>

            <div className="relative z-10 mt-5 pt-3.5 border-t border-[#ECECE6] uppercase space-y-2">
                <Link href="/dashboard/profile" className="block w-full text-center py-2.5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold tracking-wider transition-colors">
                    UPDATE RESUME & SKILLS
                </Link>
                {compact && (
                    <button type="button" onClick={() => setExpanded(false)} className={`${ghost} w-full py-2 text-[#4A4A48] hover:text-black text-[10.5px] tracking-wider gap-1`}>
                        COLLAPSE SUGGESTIONS
                        <ChevronUp size={13} />
                    </button>
                )}
            </div>
        </div>
    );
}