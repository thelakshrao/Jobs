"use client";
import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import {
    Check,
    X as XIcon,
    Mail,
    UserCheck,
    ChevronDown,
    ChevronUp,
    Briefcase,
    MapPin,
    Sparkles,
    Award,
} from "lucide-react";
import { getCompanyMonogram } from "@/dashboardComponents/jobs/JobCard";
import { computeJobMatchAnalysis } from "@/dashboardComponents/jobs/JobScoreCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";

const PIPELINE_STAGES = [
    { key: "applied", label: "APPLIED" },
    { key: "viewed", label: "APPLICATION\nVIEWED" },
    { key: "shortlist", label: "SHORTLISTED" },
    { key: "interview", label: "HIRING\nPROCESS" },
    { key: "hired", label: "HIRED" },
];

function computeStageStates(app) {
    const status = app.status || "Applied";
    const hasViewed = !!(
        app.applicationViewedAt ||
        app.resumeViewedAt ||
        app.profileViewedAt
    );
    let currentIdx = 0;
    let rejectedIdx = null;

    if (status === "Hired") {
        currentIdx = 4;
    } else if (status === "Interviewing") {
        currentIdx = 3;
    } else if (status === "Shortlisted") {
        currentIdx = 2;
    } else if (status === "Rejected") {
        if (app.interviewingAt) {
            currentIdx = 3;
            rejectedIdx = 3;
        } else {
            currentIdx = 2;
            rejectedIdx = 2;
        }
    } else {
        currentIdx = hasViewed ? 1 : 0;
    }

    return PIPELINE_STAGES.map((stage, i) => {
        if (status === "Hired") return "done";
        if (rejectedIdx !== null && i === rejectedIdx) return "rejected";
        if (i < currentIdx) return "done";
        if (i === currentIdx) return rejectedIdx !== null ? "done" : "active";
        return "pending";
    });
}

function getStageDate(app, key) {
    switch (key) {
        case "applied":
            return app.appliedAt;
        case "viewed":
            return (
                app.applicationViewedAt || app.resumeViewedAt || app.profileViewedAt
            );
        case "shortlist":
            return (
                app.shortlistedAt ||
                (app.status === "Shortlisted" ||
                    app.status === "Interviewing" ||
                    app.status === "Hired"
                    ? app.statusUpdatedAt
                    : null)
            );
        case "interview":
            return (
                app.interviewingAt ||
                (app.status === "Interviewing" || app.status === "Hired"
                    ? app.statusUpdatedAt
                    : null)
            );
        case "hired":
            return (
                app.hiredAt || (app.status === "Hired" ? app.statusUpdatedAt : null)
            );
        default:
            return null;
    }
}

function getStageLabel(app, key, state) {
    if (key === "shortlist" && state === "rejected") return "NOT\nSHORTLISTED";
    if (key === "interview" && state === "rejected") return "DID NOT\nADVANCE";
    return PIPELINE_STAGES.find((s) => s.key === key)?.label || "";
}

function fmtDate(dateVal) {
    if (!dateVal) return null;
    const d = dateVal?.toDate
        ? dateVal.toDate()
        : typeof dateVal?.seconds === "number"
            ? new Date(dateVal.seconds * 1000)
            : new Date(dateVal);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
    });
}

function PipelineTracker({ app, onOpenHiredPopup }) {
    const states = computeStageStates(app);

    return (
        <div className="w-full overflow-x-auto pt-2 pb-1">
            <div className="min-w-[420px] flex items-start">
                {PIPELINE_STAGES.map((stage, i) => {
                    const state = states[i];
                    const isLast = i === PIPELINE_STAGES.length - 1;
                    const label = getStageLabel(app, stage.key, state);
                    const date = fmtDate(getStageDate(app, stage.key));
                    const isHiredStage =
                        stage.key === "hired" && app.status === "Hired";

                    const nextState = states[i + 1];
                    const rightLineColor =
                        nextState === "rejected"
                            ? "#ef4444"
                            : state === "done" &&
                                (nextState === "done" || nextState === "active")
                                ? "#22c55e"
                                : "#EFEFEA";

                    const leftLineColor =
                        i === 0
                            ? "transparent"
                            : state === "rejected"
                                ? "#ef4444"
                                : states[i - 1] === "done" &&
                                    (state === "done" || state === "active")
                                    ? "#22c55e"
                                    : "#EFEFEA";

                    return (
                        <div
                            key={stage.key}
                            className="flex-1 flex flex-col items-center relative"
                        >
                            <div className="flex items-center w-full">
                                <div
                                    className="flex-1 h-[2px]"
                                    style={{ backgroundColor: leftLineColor }}
                                />

                                <button
                                    type="button"
                                    disabled={!isHiredStage}
                                    onClick={isHiredStage ? onOpenHiredPopup : undefined}
                                    title={isHiredStage ? "View Congratulations" : undefined}
                                    className={`w-6 h-6 rounded-full flex items-center justify-center relative z-10 border-2 shrink-0 ${isHiredStage
                                        ? "cursor-pointer hover:scale-110 transition-transform"
                                        : "cursor-default"
                                        }`}
                                    style={{
                                        backgroundColor:
                                            state === "done"
                                                ? "#22c55e"
                                                : state === "active"
                                                    ? "#ffffff"
                                                    : state === "rejected"
                                                        ? "#ef4444"
                                                        : "#ffffff",
                                        borderColor:
                                            state === "done"
                                                ? "#16a34a"
                                                : state === "active"
                                                    ? "#22c55e"
                                                    : state === "rejected"
                                                        ? "#dc2626"
                                                        : "#D4D4CE",
                                    }}
                                >
                                    {state === "done" && (
                                        <Check size={12} color="#fff" strokeWidth={3.5} />
                                    )}
                                    {state === "active" && (
                                        <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                                    )}
                                    {state === "rejected" && (
                                        <XIcon size={11} color="#fff" strokeWidth={3} />
                                    )}
                                </button>

                                <div
                                    className="flex-1 h-[2px]"
                                    style={{
                                        backgroundColor: isLast ? "transparent" : rightLineColor,
                                    }}
                                />
                            </div>

                            <div className="mt-2 text-center px-1">
                                <span
                                    className={`block text-[10px] font-bold leading-tight whitespace-pre-line ${state === "rejected"
                                        ? "text-red-600"
                                        : state === "done" || state === "active"
                                            ? "text-black"
                                            : "text-[#8A8A86]"
                                        }`}
                                >
                                    {label}
                                </span>
                                {date && (
                                    <span className="block text-[9.5px] font-normal text-[#4A4A48] mt-0.5">
                                        {date}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function AppliedJobDetailCard({
    app,
    job,
    userData,
    isSaved,
    onSaveToggle,
}) {
    const [showFullDetail, setShowFullDetail] = useState(false);
    const [showHiredModal, setShowHiredModal] = useState(false);
    const detailSectionRef = useRef(null);

    const isHired = app?.status === "Hired";
    const title = job?.title || app.jobTitle || "UNTITLED ROLE";
    const company = job?.companyName || app.companyName || "COMPANY";
    const location = [
        job?.location || app.applicantLocation,
        job?.targetCountry,
    ]
        .filter(Boolean)
        .join(", ");
    const logoUrl =
        job?.companyLogo ||
        job?.logoURL ||
        job?.logo ||
        app.companyLogo ||
        "";
    const monogram = getCompanyMonogram(company);
    const hiredDateStr = fmtDate(getStageDate(app, "hired"));

    useEffect(() => {
        if (app?.status === "Hired") {
            setShowHiredModal(true);
        } else {
            setShowHiredModal(false);
        }
    }, [app?.id, app?.status]);

    const handleToggleDetailView = () => {
        setShowFullDetail((prev) => {
            const next = !prev;
            if (next) {
                setTimeout(() => {
                    const el = detailSectionRef.current;
                    if (!el) return;

                    // Find nearest scrollable parent container (the center column)
                    let scrollParent = el.parentElement;
                    while (scrollParent && scrollParent !== document.body) {
                        const overflowY = window.getComputedStyle(scrollParent).overflowY;
                        if (
                            (overflowY === "auto" || overflowY === "scroll") &&
                            scrollParent.scrollHeight > scrollParent.clientHeight
                        ) {
                            break;
                        }
                        scrollParent = scrollParent.parentElement;
                    }

                    if (scrollParent && scrollParent !== document.body) {
                        const parentRect = scrollParent.getBoundingClientRect();
                        const elRect = el.getBoundingClientRect();
                        const targetTop =
                            scrollParent.scrollTop + (elRect.top - parentRect.top) - 8;
                        scrollParent.scrollTo({
                            top: Math.max(0, targetTop),
                            behavior: "smooth",
                        });
                    } else {
                        const navHeight =
                            document.querySelector("header")?.getBoundingClientRect()
                                .height || 148;
                        const y =
                            el.getBoundingClientRect().top +
                            window.scrollY -
                            navHeight -
                            16;
                        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
                    }
                }, 80);
            }
            return next;
        });
    };

    const metrics = useMemo(() => {
        const analysis = computeJobMatchAnalysis(
            job || { title, companyName: company },
            userData
        );

        const postedMs = job?.publishedAt?.toDate
            ? job.publishedAt.toDate().getTime()
            : job?.createdAt?.toDate
                ? job.createdAt.toDate().getTime()
                : new Date(job?.publishedAt || job?.createdAt || 0).getTime();

        const appliedMs = app?.appliedAt?.toDate
            ? app.appliedAt.toDate().getTime()
            : new Date(app?.appliedAt || 0).getTime();

        const diffHours =
            postedMs && appliedMs && appliedMs >= postedMs
                ? (appliedMs - postedMs) / (1000 * 60 * 60)
                : 6;
        const isEarlyApplicant = diffHours <= 24;

        const hasSkillsMatch =
            (analysis?.matchedSkills?.length || 0) > 0 ||
            (analysis?.score || 0) >= 60;
        const skillPct =
            analysis?.neededSkills?.length > 0
                ? Math.max(
                    15,
                    Math.round(
                        (analysis.matchedSkills.length / analysis.neededSkills.length) *
                        100
                    )
                )
                : analysis?.score || 72;

        const experiences = Array.isArray(userData?.experiences)
            ? userData.experiences
            : [];
        const expLevel = String(job?.experienceLevel || "").toLowerCase();
        const isEntry =
            !expLevel ||
            expLevel.includes("entry") ||
            expLevel.includes("fresher") ||
            expLevel.includes("0");
        const hasExperience = isEntry || experiences.length > 0;

        const userDept = String(
            userData?.department ||
            userData?.about?.department ||
            userData?.title ||
            userData?.about?.currentRole ||
            ""
        ).toLowerCase();
        const jobDept = String(
            job?.department || job?.category || title
        ).toLowerCase();
        const deptMatch =
            Boolean(analysis?.roleMatch) ||
            (userDept &&
                jobDept.split(/\s+/).some((w) => w.length > 3 && userDept.includes(w)));

        const totalApplicants =
            typeof job?.applicants === "number" && job.applicants > 0
                ? job.applicants
                : 1;
        const viewedCount =
            typeof job?.viewedApplications === "number"
                ? job.viewedApplications
                : Math.max(
                    app.applicationViewedAt || app.resumeViewedAt ? 1 : 0,
                    Math.round(totalApplicants * 0.6)
                );

        return {
            totalApplicants,
            viewedCount,
            criteria: [
                {
                    pct: isEarlyApplicant ? "99%" : "42%",
                    passed: isEarlyApplicant,
                    title: "EARLY APPLICANT",
                    subtitle: isEarlyApplicant
                        ? "CANDIDATES INCLUDING YOU APPLIED WITHIN 24 HOURS OF POSTING"
                        : "APPLIED AFTER THE INITIAL 24-HOUR EARLY WINDOW",
                },
                {
                    pct: `${skillPct}%`,
                    passed: hasSkillsMatch,
                    title: "KEYSKILLS",
                    subtitle: hasSkillsMatch
                        ? `MATCHING SKILLS FOUND (${(analysis?.matchedSkills || []).slice(0, 4).join(", ") || "CORE STACK"})`
                        : "FEW MATCHING KEYWORDS FOUND IN YOUR PROFILE & RESUME",
                },
                {
                    pct: hasExperience ? "89%" : "35%",
                    passed: hasExperience,
                    title: "WORK EXPERIENCE",
                    subtitle: hasExperience
                        ? `YOU MEET THE ${job?.experienceLevel || "REQUIRED"} EXPERIENCE CRITERIA`
                        : `EMPLOYER PREFERS ${job?.experienceLevel || "PRIOR EXPERIENCE"}`,
                },
                {
                    pct: deptMatch ? "75%" : "28%",
                    passed: deptMatch,
                    title: "DEPARTMENT & ROLE",
                    subtitle: deptMatch
                        ? `YOUR BACKGROUND ALIGNS WITH ${job?.department || title}`
                        : `ROLE LISTED UNDER ${job?.department || title}`,
                },
            ],
        };
    }, [app, job, title, company, userData]);

    const shareContactEnabled = Boolean(
        job?.shareContact ||
        job?.shareContactDetails ||
        job?.showRecruiterContact ||
        job?.contactShared ||
        app?.shareContact
    );

    const recruiterEmail =
        job?.contactEmail ||
        job?.recruiterEmail ||
        job?.hiringManagerEmail ||
        job?.posterEmail ||
        app?.recruiterEmail ||
        "";

    const recruiterName =
        job?.contactName ||
        job?.recruiterName ||
        job?.hiringManagerName ||
        job?.posterName ||
        app?.recruiterName ||
        "";

    const recruiterRole =
        job?.contactRole ||
        job?.recruiterRole ||
        job?.assignedRole ||
        job?.posterRole ||
        app?.recruiterRole ||
        "HR RECRUITER";

    return (
        <div className="space-y-4 pb-6">
            <div
                className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] p-6 uppercase"
                style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
            >
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#EFEFEA]">
                    <div className="flex items-start gap-3.5 min-w-0">
                        {logoUrl ? (
                            <img
                                src={logoUrl}
                                alt={company}
                                className="w-12 h-12 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0"
                            />
                        ) : (
                            <div className="w-12 h-12 rounded-xl bg-black text-white flex items-center justify-center text-base font-bold tracking-wider shrink-0">
                                {monogram}
                            </div>
                        )}

                        <div className="min-w-0">
                            <h1 className="text-xl font-bold text-black leading-tight">
                                {title}
                            </h1>
                            <p className="text-xs font-bold text-[#4A4A48] mt-0.5">
                                {company}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-bold text-[#4A4A48]">
                                {(job?.jobType || job?.type) && (
                                    <span className="flex items-center gap-1">
                                        <Briefcase size={12} className="text-black" />
                                        {job.jobType || job.type}
                                    </span>
                                )}
                                {location && (
                                    <span className="flex items-center gap-1">
                                        <MapPin size={12} className="text-black" />
                                        {location}
                                    </span>
                                )}
                                <Link
                                    href="/dashboard/jobs"
                                    className="text-[#3B82F6] hover:underline"
                                >
                                    VIEW SIMILAR JOBS
                                </Link>
                            </div>
                        </div>
                    </div>

                    {job && (
                        <button
                            type="button"
                            onClick={handleToggleDetailView}
                            className="px-4 py-2 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold tracking-wider flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                        >
                            {showFullDetail ? "HIDE DETAILS" : "DETAIL VIEW"}
                            {showFullDetail ? (
                                <ChevronUp size={13} />
                            ) : (
                                <ChevronDown size={13} />
                            )}
                        </button>
                    )}
                </div>

                <div className="py-5 border-b border-[#EFEFEA]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <h2 className="text-sm font-bold text-black">
                            APPLICATION STATUS
                        </h2>
                        {isHired && (
                            <button
                                type="button"
                                onClick={() => setShowHiredModal(true)}
                                className="px-3 py-1 rounded-full bg-green-600 text-white text-[10px] font-bold tracking-wider hover:bg-green-700 transition-colors cursor-pointer"
                            >
                                HIRED • VIEW CELEBRATION
                            </button>
                        )}
                    </div>
                    <PipelineTracker
                        app={app}
                        onOpenHiredPopup={() => setShowHiredModal(true)}
                    />
                </div>

                <div className="py-5 border-b border-[#EFEFEA]">
                    <h2 className="text-sm font-bold text-black mb-3">
                        ACTIVITY ON THIS JOB
                    </h2>
                    <div className="grid grid-cols-2 rounded-2xl bg-white border border-[#EFEFEA] divide-x divide-[#EFEFEA]">
                        <div className="px-5 py-4 flex items-center gap-3">
                            <span className="text-2xl font-bold text-black">
                                {metrics.totalApplicants}
                            </span>
                            <span className="text-[11px] font-bold text-[#4A4A48] leading-snug">
                                TOTAL
                                <br />
                                APPLICATIONS
                            </span>
                        </div>
                        <div className="px-5 py-4 flex items-center gap-3">
                            <span className="text-2xl font-bold text-black">
                                {metrics.viewedCount}
                            </span>
                            <span className="text-[11px] font-bold text-[#4A4A48] leading-snug">
                                APPLICATIONS
                                <br />
                                VIEWED BY RECRUITER
                            </span>
                        </div>
                    </div>
                </div>

                <div className="pt-5">
                    <h2 className="text-sm font-bold text-black">
                        WHAT MAY WORK FOR YOU?
                    </h2>
                    <p className="text-[11.5px] font-normal text-[#4A4A48] mt-0.5 mb-4">
                        FOLLOWING CRITERIA SUGGESTS HOW WELL YOUR APPLICATION MATCHES THIS
                        ROLE.
                    </p>

                    <div className="space-y-4">
                        {metrics.criteria.map((item) => (
                            <div key={item.title} className="flex items-start gap-3.5">
                                <div className="w-12 h-12 rounded-full bg-white border border-[#EFEFEA] flex items-center justify-center text-xs font-bold text-black shrink-0">
                                    {item.pct}
                                </div>

                                <div className="flex-1 min-w-0 pt-0.5">
                                    <div className="flex items-center gap-1.5">
                                        {item.passed ? (
                                            <span className="w-4 h-4 rounded-full bg-green-600 text-white flex items-center justify-center shrink-0">
                                                <Check size={10} strokeWidth={3.5} />
                                            </span>
                                        ) : (
                                            <span className="w-4 h-4 rounded-full border border-[#8A8A86] text-[#8A8A86] flex items-center justify-center shrink-0">
                                                <XIcon size={10} strokeWidth={2.5} />
                                            </span>
                                        )}
                                        <span className="text-xs font-bold text-black">
                                            {item.title}
                                        </span>
                                    </div>
                                    <p className="text-[11.5px] font-normal text-[#4A4A48] mt-1 leading-snug">
                                        {item.subtitle}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {shareContactEnabled && recruiterEmail && (
                    <div className="mt-6 pt-5 border-t border-[#EFEFEA]">
                        <h2 className="text-xs font-bold text-[#4A4A48] tracking-wider mb-3">
                            HIRING CONTACT SHARED BY EMPLOYER
                        </h2>
                        <div className="rounded-2xl bg-white border border-[#EFEFEA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/10 text-[#3B82F6] flex items-center justify-center shrink-0">
                                    <UserCheck size={18} />
                                </div>
                                <div>
                                    {recruiterName && (
                                        <p className="text-xs font-bold text-black">
                                            {recruiterName}
                                        </p>
                                    )}
                                    <p className="text-[11px] font-bold text-[#3B82F6] mt-0.5">
                                        {recruiterRole}
                                    </p>
                                    <a
                                        href={`mailto:${recruiterEmail}`}
                                        className="inline-flex items-center gap-1.5 text-xs font-bold text-black hover:text-[#3B82F6] mt-1 lowercase"
                                    >
                                        <Mail size={13} className="text-[#4A4A48]" />
                                        {recruiterEmail}
                                    </a>
                                </div>
                            </div>

                            <a
                                href={`mailto:${recruiterEmail}?subject=${encodeURIComponent(`Application for ${title} - ${company}`)}`}
                                className="px-4 py-2 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[10.5px] font-bold tracking-wider text-center transition-colors shrink-0"
                            >
                                EMAIL RECRUITER
                            </a>
                        </div>
                    </div>
                )}
            </div>

            <div ref={detailSectionRef}>
                {showFullDetail && job && (
                    <JobDetail
                        job={job}
                        isSaved={isSaved}
                        onSaveToggle={onSaveToggle}
                    />
                )}
            </div>

            {isHired && showHiredModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
                    onClick={() => setShowHiredModal(false)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#FCFCFA] border border-[#EFEFEA] p-7 text-center uppercase"
                        style={{
                            fontFamily: "Arial, Helvetica, sans-serif",
                            boxShadow: "0 20px 60px rgba(0,0,0,0.22)",
                        }}
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 360 220"
                            fill="none"
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none"
                        >
                            <path
                                d="M -25 140 C 35 120, 128 80, 128 32 C 128 -10, 44 -12, 42 42 C 40 105, 168 165, 345 110"
                                stroke="#3B82F6"
                                strokeOpacity="0.18"
                                strokeWidth="22"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>

                        <button
                            type="button"
                            onClick={() => setShowHiredModal(false)}
                            aria-label="Close congratulations"
                            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white border border-[#EFEFEA] hover:border-black flex items-center justify-center text-black cursor-pointer transition-colors"
                        >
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

                            <h3 className="text-2xl font-bold text-black tracking-tight">
                                CONGRATULATIONS!
                            </h3>

                            <p className="text-xs font-bold text-[#3B82F6] mt-1">
                                YOU HAVE BEEN HIRED AS {title}
                            </p>

                            <p className="text-[12.5px] font-normal text-[#4A4A48] leading-relaxed mt-3 normal-case">
                                Congratulations on landing the{" "}
                                <span className="font-bold text-black">{title}</span> role at{" "}
                                <span className="font-bold text-black">{company}</span>
                                {hiredDateStr ? ` on ${hiredDateStr}` : ""}! Your entire
                                hiring pipeline is now complete.
                            </p>

                            <div className="w-full mt-6 flex flex-col sm:flex-row gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowHiredModal(false)}
                                    className="flex-1 py-2.5 px-5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold tracking-wider transition-colors cursor-pointer"
                                >
                                    VIEW APPLICATION
                                </button>
                                <Link
                                    href="/dashboard/messages"
                                    onClick={() => setShowHiredModal(false)}
                                    className="flex-1 py-2.5 px-5 rounded-full bg-white text-black border border-[#EFEFEA] hover:border-black text-[11px] font-bold tracking-wider text-center transition-colors"
                                >
                                    OPEN MESSAGES
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}