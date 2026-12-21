"use client";
import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { Check, X as XIcon, Mail, UserCheck, ChevronDown, ChevronUp, Briefcase, MapPin, Sparkles, Award } from "lucide-react";
import { getCompanyMonogram } from "@/dashboardComponents/jobs/JobCard";
import { computeJobMatchAnalysis } from "@/dashboardComponents/jobs/JobScoreCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";

const FONT = { fontFamily: "Arial, Helvetica, sans-serif" };
const STAGES = [
    ["applied", "APPLIED"],
    ["viewed", "APPLICATION\nVIEWED"],
    ["shortlist", "SHORTLISTED"],
    ["interview", "HIRING\nPROCESS"],
    ["hired", "HIRED"],
];
const DOT = {
    done: ["#22c55e", "#16a34a"],
    active: ["#ffffff", "#22c55e"],
    rejected: ["#ef4444", "#dc2626"],
    pending: ["#ffffff", "#D4D4CE"],
};
const first = (...v) => v.find(Boolean) || "";
const toMs = (v) => (v?.toDate ? v.toDate() : new Date(v || 0)).getTime();
const BLACK_BTN = "bg-black text-white border border-black hover:bg-white hover:text-black font-bold tracking-wider transition-colors";

function stageStates(app) {
    const status = app.status || "Applied";
    const viewed = !!(app.applicationViewedAt || app.resumeViewedAt || app.profileViewedAt);
    const rejected = status === "Rejected" ? (app.interviewingAt || app.interviewAt ? 3 : 2) : null;
    const current = { Hired: 4, Interviewing: 3, Interview: 3, Shortlisted: 2 }[status] ?? rejected ?? (viewed ? 1 : 0);
    return STAGES.map((_, i) =>
        status === "Hired" ? "done" : i === rejected ? "rejected" : i < current ? "done" : i === current ? (rejected !== null ? "done" : "active") : "pending"
    );
}

function stageDate(app, key) {
    const when = (...statuses) => (statuses.includes(app.status) ? app.statusUpdatedAt : null);
    return (
        {
            applied: app.appliedAt,
            viewed: app.applicationViewedAt || app.resumeViewedAt || app.profileViewedAt,
            shortlist: app.shortlistedAt || when("Shortlisted", "Interview", "Interviewing", "Hired"),
            interview: app.interviewingAt || app.interviewAt || when("Interview", "Interviewing", "Hired"),
            hired: app.hiredAt || when("Hired"),
        }[key] ?? null
    );
}

function fmtDate(v) {
    if (!v) return null;
    const d = v?.toDate ? v.toDate() : typeof v?.seconds === "number" ? new Date(v.seconds * 1000) : new Date(v);
    return isNaN(d.getTime()) ? null : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}

function PipelineTracker({ app, onOpenHired }) {
    const states = stageStates(app);
    const link = (i) => (states[i] === "rejected" ? "#ef4444" : states[i - 1] === "done" && ["done", "active"].includes(states[i]) ? "#22c55e" : "#EFEFEA");

    return (
        <div className="w-full overflow-x-auto pt-2 pb-1">
            <div className="min-w-[420px] flex items-start">
                {STAGES.map(([key, baseLabel], i) => {
                    const state = states[i];
                    const label = key === "shortlist" && state === "rejected" ? "NOT\nSHORTLISTED" : key === "interview" && state === "rejected" ? "DID NOT\nADVANCE" : baseLabel;
                    const date = fmtDate(stageDate(app, key));
                    const hired = key === "hired" && app.status === "Hired";
                    const [bg, border] = DOT[state];
                    return (
                        <div key={key} className="flex-1 flex flex-col items-center relative">
                            <div className="flex items-center w-full">
                                <div className="flex-1 h-[2px]" style={{ backgroundColor: i === 0 ? "transparent" : link(i) }} />
                                <button
                                    type="button"
                                    disabled={!hired}
                                    onClick={hired ? onOpenHired : undefined}
                                    title={hired ? "View Congratulations" : undefined}
                                    className={`w-6 h-6 rounded-full flex items-center justify-center relative z-10 border-2 shrink-0 ${hired ? "cursor-pointer hover:scale-110 transition-transform" : "cursor-default"}`}
                                    style={{ backgroundColor: bg, borderColor: border }}
                                >
                                    {state === "done" && <Check size={12} color="#fff" strokeWidth={3.5} />}
                                    {state === "active" && <div className="w-2.5 h-2.5 rounded-full bg-green-500" />}
                                    {state === "rejected" && <XIcon size={11} color="#fff" strokeWidth={3} />}
                                </button>
                                <div className="flex-1 h-[2px]" style={{ backgroundColor: i === STAGES.length - 1 ? "transparent" : link(i + 1) }} />
                            </div>
                            <div className="mt-2 text-center px-1">
                                <span className={`block text-[10px] font-bold leading-tight whitespace-pre-line ${state === "rejected" ? "text-red-600" : state === "pending" ? "text-[#8A8A86]" : "text-black"}`}>{label}</span>
                                {date && <span className="block text-[9.5px] font-normal text-[#4A4A48] mt-0.5">{date}</span>}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function HiredModal({ title, company, dateText, onClose }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
            <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#FCFCFA] border border-[#EFEFEA] p-7 text-center uppercase" style={{ ...FONT, boxShadow: "0 20px 60px rgba(0,0,0,0.22)" }}>
                <svg aria-hidden="true" viewBox="0 0 360 220" fill="none" className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none">
                    <path d="M -25 140 C 35 120, 128 80, 128 32 C 128 -10, 44 -12, 42 42 C 40 105, 168 165, 345 110" stroke="#3B82F6" strokeOpacity="0.18" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <button type="button" onClick={onClose} aria-label="Close congratulations" className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white border border-[#EFEFEA] hover:border-black flex items-center justify-center text-black cursor-pointer transition-colors">
                    <XIcon size={15} />
                </button>
                <div className="relative z-10 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl bg-green-600 text-white flex items-center justify-center shadow-md mb-4">
                        <Award size={32} />
                    </div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-800 text-[10.5px] font-bold tracking-wider mb-2">
                        <Sparkles size={12} />
                        OFFER & HIRING COMPLETE
                    </span>
                    <h3 className="text-2xl font-bold text-black tracking-tight">CONGRATULATIONS!</h3>
                    <p className="text-xs font-bold text-[#3B82F6] mt-1">YOU HAVE BEEN HIRED AS {title}</p>
                    <p className="text-[12.5px] font-normal text-[#4A4A48] leading-relaxed mt-3 normal-case">
                        Congratulations on landing the <span className="font-bold text-black">{title}</span> role at <span className="font-bold text-black">{company}</span>
                        {dateText ? ` on ${dateText}` : ""}! Your entire hiring pipeline is now complete.
                    </p>
                    <div className="w-full mt-6 flex flex-col sm:flex-row gap-2.5">
                        <button type="button" onClick={onClose} className={`flex-1 py-2.5 px-5 rounded-full text-[11px] cursor-pointer ${BLACK_BTN}`}>VIEW APPLICATION</button>
                        <Link href="/dashboard/messages" onClick={onClose} className="flex-1 py-2.5 px-5 rounded-full bg-white text-black border border-[#EFEFEA] hover:border-black text-[11px] font-bold tracking-wider text-center transition-colors">OPEN MESSAGES</Link>
                    </div>
                </div>
            </div>
        </div>
    );
}

function scrollToDetail(el) {
    let parent = el.parentElement;
    while (parent && parent !== document.body) {
        const { overflowY } = getComputedStyle(parent);
        if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight) break;
        parent = parent.parentElement;
    }
    if (parent && parent !== document.body) {
        const top = parent.scrollTop + (el.getBoundingClientRect().top - parent.getBoundingClientRect().top) - 8;
        return parent.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    const nav = document.querySelector("header")?.getBoundingClientRect().height || 148;
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - nav - 16), behavior: "smooth" });
}

export default function AppliedJobDetailCard({ app, job, userData, isSaved, onSaveToggle }) {
    const [showDetail, setShowDetail] = useState(false);
    const [showHired, setShowHired] = useState(false);
    const detailRef = useRef(null);

    const isHired = app?.status === "Hired";
    const title = job?.title || app.jobTitle || "UNTITLED ROLE";
    const company = job?.companyName || app.companyName || "COMPANY";
    const location = [job?.location || app.applicantLocation, job?.targetCountry].filter(Boolean).join(", ");
    const logo = job?.companyLogo || job?.logoURL || job?.logo || app.companyLogo || "";
    const jobType = job?.jobType || job?.type;
    const dept = job?.department || title;

    useEffect(() => setShowHired(app?.status === "Hired"), [app?.id, app?.status]);

    const toggleDetail = () => {
        if (!showDetail) setTimeout(() => detailRef.current && scrollToDetail(detailRef.current), 80);
        setShowDetail(!showDetail);
    };

    const metrics = useMemo(() => {
        const analysis = computeJobMatchAnalysis(job || { title, companyName: company }, userData);
        const postedMs = toMs(job?.publishedAt || job?.createdAt);
        const appliedMs = toMs(app?.appliedAt);
        const early = (postedMs && appliedMs && appliedMs >= postedMs ? (appliedMs - postedMs) / 36e5 : 6) <= 24;

        const matched = analysis?.matchedSkills || [];
        const needed = analysis?.neededSkills || [];
        const skillsOk = matched.length > 0 || (analysis?.score || 0) >= 60;
        const skillPct = needed.length ? Math.max(15, Math.round((matched.length / needed.length) * 100)) : analysis?.score || 72;

        const level = String(job?.experienceLevel || "").toLowerCase();
        const entry = !level || ["entry", "fresher", "0"].some((k) => level.includes(k));
        const expOk = entry || (Array.isArray(userData?.experiences) && userData.experiences.length > 0);

        const userDept = String(userData?.department || userData?.about?.department || userData?.title || userData?.about?.currentRole || "").toLowerCase();
        const jobDept = String(job?.department || job?.category || title).toLowerCase();
        const deptOk = Boolean(analysis?.roleMatch) || (userDept && jobDept.split(/\s+/).some((w) => w.length > 3 && userDept.includes(w)));

        const total = typeof job?.applicants === "number" && job.applicants > 0 ? job.applicants : 1;
        const viewed = typeof job?.viewedApplications === "number" ? job.viewedApplications : Math.max(app.applicationViewedAt || app.resumeViewedAt ? 1 : 0, Math.round(total * 0.6));

        return {
            total,
            viewed,
            criteria: [
                {
                    pct: early ? "99%" : "42%",
                    passed: early,
                    title: "EARLY APPLICANT",
                    subtitle: early ? "CANDIDATES INCLUDING YOU APPLIED WITHIN 24 HOURS OF POSTING" : "APPLIED AFTER THE INITIAL 24-HOUR EARLY WINDOW",
                },
                {
                    pct: `${skillPct}%`,
                    passed: skillsOk,
                    title: "KEYSKILLS",
                    subtitle: skillsOk ? `MATCHING SKILLS FOUND (${matched.slice(0, 4).join(", ") || "CORE STACK"})` : "FEW MATCHING KEYWORDS FOUND IN YOUR PROFILE & RESUME",
                },
                {
                    pct: expOk ? "89%" : "35%",
                    passed: expOk,
                    title: "WORK EXPERIENCE",
                    subtitle: expOk ? `YOU MEET THE ${job?.experienceLevel || "REQUIRED"} EXPERIENCE CRITERIA` : `EMPLOYER PREFERS ${job?.experienceLevel || "PRIOR EXPERIENCE"}`,
                },
                {
                    pct: deptOk ? "75%" : "28%",
                    passed: deptOk,
                    title: "DEPARTMENT & ROLE",
                    subtitle: deptOk ? `YOUR BACKGROUND ALIGNS WITH ${dept}` : `ROLE LISTED UNDER ${dept}`,
                },
            ],
        };
    }, [app, job, title, company, dept, userData]);

    const shared = Boolean(job?.shareContact || job?.shareContactDetails || job?.showRecruiterContact || job?.contactShared || app?.shareContact);
    const email = first(job?.contactEmail, job?.recruiterEmail, job?.hiringManagerEmail, job?.posterEmail, app?.recruiterEmail);
    const name = first(job?.contactName, job?.recruiterName, job?.hiringManagerName, job?.posterName, app?.recruiterName);
    const role = first(job?.contactRole, job?.recruiterRole, job?.assignedRole, job?.posterRole, app?.recruiterRole, "HR RECRUITER");
    const Chevron = showDetail ? ChevronUp : ChevronDown;

    return (
        <div className="space-y-4 pb-6">
            <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] p-6 uppercase" style={FONT}>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#EFEFEA]">
                    <div className="flex items-start gap-3.5 min-w-0">
                        {logo ? (
                            <img src={logo} alt={company} className="w-12 h-12 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0" />
                        ) : (
                            <div className="w-12 h-12 rounded-xl bg-black text-white flex items-center justify-center text-base font-bold tracking-wider shrink-0">{getCompanyMonogram(company)}</div>
                        )}
                        <div className="min-w-0">
                            <h1 className="text-xl font-bold text-black leading-tight">{title}</h1>
                            <p className="text-xs font-bold text-[#4A4A48] mt-0.5">{company}</p>
                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-bold text-[#4A4A48]">
                                {jobType && (
                                    <span className="flex items-center gap-1">
                                        <Briefcase size={12} className="text-black" />
                                        {jobType}
                                    </span>
                                )}
                                {location && (
                                    <span className="flex items-center gap-1">
                                        <MapPin size={12} className="text-black" />
                                        {location}
                                    </span>
                                )}
                                <Link href="/dashboard/jobs" className="text-[#3B82F6] hover:underline">VIEW SIMILAR JOBS</Link>
                            </div>
                        </div>
                    </div>
                    {job && (
                        <button type="button" onClick={toggleDetail} className={`px-4 py-2 rounded-full text-[11px] flex items-center gap-1.5 shrink-0 cursor-pointer ${BLACK_BTN}`}>
                            {showDetail ? "HIDE DETAILS" : "DETAIL VIEW"}
                            <Chevron size={13} />
                        </button>
                    )}
                </div>

                <div className="py-5 border-b border-[#EFEFEA]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <h2 className="text-sm font-bold text-black">APPLICATION STATUS</h2>
                        {isHired && (
                            <button type="button" onClick={() => setShowHired(true)} className="px-3 py-1 rounded-full bg-green-600 text-white text-[10px] font-bold tracking-wider hover:bg-green-700 transition-colors cursor-pointer">
                                HIRED • VIEW CELEBRATION
                            </button>
                        )}
                    </div>
                    <PipelineTracker app={app} onOpenHired={() => setShowHired(true)} />
                </div>

                <div className="py-5 border-b border-[#EFEFEA]">
                    <h2 className="text-sm font-bold text-black mb-3">ACTIVITY ON THIS JOB</h2>
                    <div className="grid grid-cols-2 rounded-2xl bg-white border border-[#EFEFEA] divide-x divide-[#EFEFEA]">
                        {[[metrics.total, "TOTAL", "APPLICATIONS"], [metrics.viewed, "APPLICATIONS", "VIEWED BY RECRUITER"]].map(([n, a, b]) => (
                            <div key={a} className="px-5 py-4 flex items-center gap-3">
                                <span className="text-2xl font-bold text-black">{n}</span>
                                <span className="text-[11px] font-bold text-[#4A4A48] leading-snug">{a}<br />{b}</span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="pt-5">
                    <h2 className="text-sm font-bold text-black">WHAT MAY WORK FOR YOU?</h2>
                    <p className="text-[11.5px] font-normal text-[#4A4A48] mt-0.5 mb-4">FOLLOWING CRITERIA SUGGESTS HOW WELL YOUR APPLICATION MATCHES THIS ROLE.</p>
                    <div className="space-y-4">
                        {metrics.criteria.map((c) => (
                            <div key={c.title} className="flex items-start gap-3.5">
                                <div className="w-12 h-12 rounded-full bg-white border border-[#EFEFEA] flex items-center justify-center text-xs font-bold text-black shrink-0">{c.pct}</div>
                                <div className="flex-1 min-w-0 pt-0.5">
                                    <div className="flex items-center gap-1.5">
                                        {c.passed ? (
                                            <span className="w-4 h-4 rounded-full bg-green-600 text-white flex items-center justify-center shrink-0"><Check size={10} strokeWidth={3.5} /></span>
                                        ) : (
                                            <span className="w-4 h-4 rounded-full border border-[#8A8A86] text-[#8A8A86] flex items-center justify-center shrink-0"><XIcon size={10} strokeWidth={2.5} /></span>
                                        )}
                                        <span className="text-xs font-bold text-black">{c.title}</span>
                                    </div>
                                    <p className="text-[11.5px] font-normal text-[#4A4A48] mt-1 leading-snug">{c.subtitle}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {shared && email && (
                    <div className="mt-6 pt-5 border-t border-[#EFEFEA]">
                        <h2 className="text-xs font-bold text-[#4A4A48] tracking-wider mb-3">HIRING CONTACT SHARED BY EMPLOYER</h2>
                        <div className="rounded-2xl bg-white border border-[#EFEFEA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/10 text-[#3B82F6] flex items-center justify-center shrink-0"><UserCheck size={18} /></div>
                                <div>
                                    {name && <p className="text-xs font-bold text-black">{name}</p>}
                                    <p className="text-[11px] font-bold text-[#3B82F6] mt-0.5">{role}</p>
                                    <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-black hover:text-[#3B82F6] mt-1 lowercase">
                                        <Mail size={13} className="text-[#4A4A48]" />
                                        {email}
                                    </a>
                                </div>
                            </div>
                            <a href={`mailto:${email}?subject=${encodeURIComponent(`Application for ${title} - ${company}`)}`} className={`px-4 py-2 rounded-full text-[10.5px] text-center shrink-0 ${BLACK_BTN}`}>
                                EMAIL RECRUITER
                            </a>
                        </div>
                    </div>
                )}
            </div>

            <div ref={detailRef}>{showDetail && job && <JobDetail job={job} isSaved={isSaved} onSaveToggle={onSaveToggle} />}</div>

            {isHired && showHired && <HiredModal title={title} company={company} dateText={fmtDate(stageDate(app, "hired"))} onClose={() => setShowHired(false)} />}
        </div>
    );
}