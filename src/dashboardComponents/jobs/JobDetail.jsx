"use client";
import { useState, useMemo } from "react";
import {
  MapPin,
  Briefcase,
  DollarSign,
  Bookmark,
  BookmarkCheck,
  Share2,
  Link2,
  Check,
  ExternalLink,
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import JobApplyModal from "@/dashboardComponents/jobs/Jobapplymodal";
import { CURRENCIES } from "@/app/employer/dashboard/create-job/constants";
import DetailSectionsView from "@/components/jobs/DetailSectionsView";
import { getCompanyMonogram } from "@/dashboardComponents/jobs/JobCard";
import { computeJobMatchAnalysis } from "@/dashboardComponents/jobs/JobScoreCard";

function getSymbol(code) {
  return CURRENCIES.find((c) => c.code === code)?.symbol || code || "₹";
}

function formatSalary(job) {
  const code = job.currencies?.[0] || "INR";
  const sym = getSymbol(code);
  if (job.payStructure === "Negotiable") return "Negotiable";
  if (job.payStructure === "Salary Range" && job.salaryMin && job.salaryMax)
    return `${sym}${Number(job.salaryMin).toLocaleString()} – ${sym}${Number(job.salaryMax).toLocaleString()} ${job.salaryUnit || ""}`.trim();
  if (job.payStructure === "Fixed" && job.fixedSalary)
    return `${sym}${Number(job.fixedSalary).toLocaleString()} ${job.salaryUnit || ""}`.trim();
  if (job.payStructure === "Hourly" && job.hourlyRate)
    return `${sym}${job.hourlyRate} / hr`;
  return "Not disclosed";
}

export default function JobDetail({
  job,
  isSaved,
  onSaveToggle,
  userData = null,
  onMobileViewScore,
}) {
  const [applied, setApplied] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const salary = formatSalary(job);
  const location = [job.location, job.targetCountry].filter(Boolean).join(", ");
  const logoUrl =
    job.companyLogo || job.logoURL || job.logo || job.companyLogoUrl || "";
  const monogram = getCompanyMonogram(job.companyName);

  const isExternal = job.postingMode === "external" && job.externalCareerUrl;
  const isReferral = job.postingMode === "referral";

  const analysis = useMemo(
    () => computeJobMatchAnalysis(job, userData),
    [job, userData]
  );

  const handleSave = async () => {
    const user = auth.currentUser;
    if (!user) return;
    const ref = doc(db, "savedJobs", `${user.uid}_${job.id}`);
    if (isSaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        applicantUid: user.uid,
        jobId: job.id,
        savedAt: new Date().toISOString(),
      });
    }
    onSaveToggle(job.id);
  };

  const jobLink = () => {
    const base = (
      process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
    ).replace(/\/$/, "");
    return `${base}/dashboard/jobs?jobId=${job.id}`;
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(jobLink());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", jobLink());
    }
  };

  const handleShare = async () => {
    const data = {
      title: `${job.title}${job.companyName ? ` at ${job.companyName}` : ""}`,
      text: "Check out this job on Jobs Abroad",
      url: jobLink(),
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
      } catch (e) {
        if (e?.name !== "AbortError") handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  const summaryStats = [
    { label: "Experience Level", value: job.experienceLevel || "Any" },
    { label: "Job Type", value: job.type || job.jobType || "Full-time" },
    { label: "Work Mode", value: job.workType || "On-site" },
    {
      label: "Applicants",
      value:
        typeof job.applicants === "number"
          ? `${job.applicants} applied`
          : "Open",
    },
  ];

  const ApplyButton = ({ fullWidth = false }) => {
    const colorStyles = fullWidth
      ? "bg-black text-white border border-black hover:bg-white hover:text-black w-full py-3.5"
      : "bg-[#3B82F6] hover:bg-black text-white px-6 py-2.5";

    if (isExternal) {
      return (
        <a
          href={job.externalCareerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex items-center justify-center gap-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${colorStyles}`}
        >
          Apply Now
          <ExternalLink size={14} />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => setShowApplyModal(true)}
        disabled={applied}
        className={`flex items-center justify-center rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-70 ${applied
          ? `bg-green-600 text-white border border-green-600 ${fullWidth ? "w-full py-3.5" : "px-6 py-2.5"}`
          : colorStyles
          }`}
      >
        {applied ? "Applied!" : "Apply Now"}
      </button>
    );
  };

  const matchBadgeText = analysis
    ? analysis.score >= 75
      ? "STRONG MATCH"
      : analysis.score >= 60
        ? "MODERATE MATCH"
        : "WEAK MATCH"
    : "";

  return (
    <div
      className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] overflow-hidden uppercase mb-6"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <div className="px-4 sm:px-6 py-5 border-b border-[#EFEFEA]">
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={job.companyName || "Company"}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-black text-white flex items-center justify-center text-sm sm:text-base font-bold tracking-wider shrink-0">
                {monogram}
              </div>
            )}

            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-bold text-[#4A4A48] truncate">
                {job.companyName || "Company"}
              </p>
              <h1 className="text-lg sm:text-2xl font-bold text-black leading-tight mt-0.5">
                {job.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 sm:gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleSave}
                aria-label="Save job"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#EFEFEA] bg-white hover:border-black transition-colors cursor-pointer"
              >
                {isSaved ? (
                  <BookmarkCheck size={15} className="text-black" />
                ) : (
                  <Bookmark size={15} className="text-[#4A4A48]" />
                )}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                title="Copy link"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#EFEFEA] bg-white hover:border-black transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check size={15} className="text-green-600" />
                ) : (
                  <Link2 size={15} className="text-[#4A4A48]" />
                )}
              </button>
              <button
                type="button"
                onClick={handleShare}
                title="Share"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#EFEFEA] bg-white hover:border-black transition-colors cursor-pointer"
              >
                <Share2 size={15} className="text-[#4A4A48]" />
              </button>
            </div>

            {analysis && (
              <div
                onClick={onMobileViewScore}
                role={onMobileViewScore ? "button" : undefined}
                tabIndex={onMobileViewScore ? 0 : undefined}
                onKeyDown={(e) => {
                  if (
                    onMobileViewScore &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    onMobileViewScore();
                  }
                }}
                className={`min-[800px]:hidden flex flex-col items-end text-right bg-white border border-[#EFEFEA] hover:border-black transition-colors rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 ${onMobileViewScore ? "cursor-pointer" : ""
                  }`}
              >
                <span className="text-xl sm:text-2xl font-bold text-black leading-none tracking-tight">
                  {analysis.score}%
                </span>
                <span className="text-[8.5px] sm:text-[9.5px] font-bold text-[#4A4A48] leading-tight mt-1">
                  SCORE · {matchBadgeText}
                </span>
                {onMobileViewScore && (
                  <span className="mt-1 text-[8.5px] sm:text-[9.5px] font-bold text-[#3B82F6] underline underline-offset-2 uppercase">
                    VIEW MORE
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3.5 text-xs font-bold text-[#4A4A48]">
          {(job.type || job.jobType) && (
            <span className="flex items-center gap-1.5">
              <Briefcase size={13} className="text-black shrink-0" />
              {job.type || job.jobType}
            </span>
          )}
          {location && (
            <span className="flex items-center gap-1.5">
              <MapPin size={13} className="text-black shrink-0" />
              {location}
            </span>
          )}
          <span className="flex items-center gap-1 text-black">
            <DollarSign size={13} className="text-black shrink-0" />
            {salary}
          </span>
        </div>

        {isReferral && job.referralContactName && (
          <div className="mt-3 px-3.5 py-2 bg-white border border-[#EFEFEA] rounded-xl text-xs font-bold text-black">
            REFERRED BY {job.referralContactName} · {job.companyName}
          </div>
        )}

        <div className="flex items-center gap-2.5 mt-4">
          <ApplyButton />
        </div>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 rounded-2xl border border-[#EFEFEA] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#EFEFEA]">
          {summaryStats.map(({ label, value }) => (
            <div key={label} className="px-4 py-3.5">
              <p className="text-[11px] font-normal text-[#4A4A48] mb-1">
                {label}
              </p>
              <p className="text-[13px] font-bold text-black">{value}</p>
            </div>
          ))}
        </div>

        {job.perks?.length > 0 && (
          <div>
            <h2 className="text-[12.5px] font-bold text-black tracking-wide mb-2">
              BENEFITS & PERKS
            </h2>
            <div className="flex flex-wrap gap-2">
              {job.perks.map((p) => (
                <span
                  key={p}
                  className="text-[11px] font-bold px-3 py-1 rounded-full border border-[#EFEFEA] bg-white text-black"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="text-black normal-case [&_h1]:!text-[14px] [&_h2]:!text-[13.5px] [&_h3]:!text-[13px] [&_h4]:!text-[12.5px] [&_h1]:!font-bold [&_h2]:!font-bold [&_h3]:!font-bold [&_h4]:!font-bold [&_h1]:!mb-1.5 [&_h2]:!mb-1.5 [&_h3]:!mb-1">
          <DetailSectionsView job={job} variant="detail" />
        </div>

        <div className="pt-4 border-t border-[#EFEFEA]">
          <ApplyButton fullWidth />
        </div>
      </div>

      {showApplyModal && !isExternal && (
        <JobApplyModal
          job={job}
          onClose={() => setShowApplyModal(false)}
          onApplied={() => {
            setApplied(true);
            setShowApplyModal(false);
          }}
        />
      )}
    </div>
  );
}