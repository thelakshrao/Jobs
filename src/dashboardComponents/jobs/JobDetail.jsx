"use client";
import { useState, useMemo, useEffect } from "react";
import {
  MapPin, Briefcase, DollarSign, Bookmark, BookmarkCheck,
  Share2, Link2, Check, ExternalLink,
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, deleteDoc, collection, query, where, getDocs } from "firebase/firestore";
import JobApplyModal from "@/dashboardComponents/jobs/Jobapplymodal";
import { CURRENCIES } from "@/app/employer/dashboard/create-job/constants";
import DetailSectionsView from "@/components/jobs/DetailSectionsView";
import { getCompanyMonogram } from "@/dashboardComponents/jobs/JobCard";
import { computeJobMatchAnalysis } from "@/dashboardComponents/jobs/JobScoreCard";

const formatSalary = (job) => {
  const code = job.currencies?.[0] || "INR";
  const sym = CURRENCIES.find((c) => c.code === code)?.symbol || code || "₹";
  const map = {
    Negotiable: "Negotiable",
    "Salary Range": job.salaryMin && job.salaryMax && `${sym}${Number(job.salaryMin).toLocaleString()} – ${sym}${Number(job.salaryMax).toLocaleString()} ${job.salaryUnit || ""}`.trim(),
    Fixed: job.fixedSalary && `${sym}${Number(job.fixedSalary).toLocaleString()} ${job.salaryUnit || ""}`.trim(),
    Hourly: job.hourlyRate && `${sym}${job.hourlyRate} / hr`,
  };
  return map[job.payStructure] || "Not disclosed";
};

export default function JobDetail({ job, isSaved, onSaveToggle, userData = null, onMobileViewScore }) {
  const [applied, setApplied] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || !job?.id) return;
    getDocs(query(collection(db, "applications"), where("jobId", "==", job.id), where("applicantUid", "==", uid)))
      .then((snap) => setApplied(!snap.empty))
      .catch(() => { });
  }, [job?.id]);

  const analysis = useMemo(() => computeJobMatchAnalysis(job, userData), [job, userData]);
  const location = [job.location, job.targetCountry].filter(Boolean).join(", ");
  const logoUrl = job.companyLogo || job.logoURL || job.logo || job.companyLogoUrl || "";
  const isExternal = job.postingMode === "external" && job.externalCareerUrl;

  const handleSave = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const ref = doc(db, "savedJobs", `${uid}_${job.id}`);
    isSaved ? await deleteDoc(ref) : await setDoc(ref, { applicantUid: uid, jobId: job.id, savedAt: new Date().toISOString() });
    onSaveToggle(job.id);
  };

  const jobUrl = `${(process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "")}/dashboard/jobs?jobId=${job.id}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jobUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", jobUrl);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${job.title} at ${job.companyName || "Jobs Abroad"}`, url: jobUrl });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    handleCopy();
  };

  const stats = [
    ["Experience Level", job.experienceLevel || "Any"],
    ["Job Type", job.type || job.jobType || "Full-time"],
    ["Work Mode", job.workType || "On-site"],
    ["Applicants", typeof job.applicants === "number" ? `${job.applicants} applied` : "Open"],
  ];

  const badgeText = analysis ? (analysis.score >= 75 ? "STRONG MATCH" : analysis.score >= 60 ? "MODERATE MATCH" : "WEAK MATCH") : "";

  const renderApplyCta = (fullWidth = false) => {
    const base = `flex items-center justify-center gap-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${fullWidth ? "w-full py-3.5" : "px-6 py-2.5"}`;
    if (isExternal) {
      return (
        <a href={job.externalCareerUrl} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#3B82F6] hover:bg-black text-white`}>
          Apply Now <ExternalLink size={14} />
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setShowApplyModal(true)}
        className={`${base} ${applied ? "bg-black text-white hover:bg-[#3B82F6]" : "bg-[#3B82F6] hover:bg-black text-white"}`}
      >
        {applied ? "Applied ✓" : "Apply Now"}
      </button>
    );
  };

  return (
    <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] overflow-hidden uppercase mb-6" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div className="px-4 sm:px-6 py-5 border-b border-[#EFEFEA]">
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
            {logoUrl ? (
              <img src={logoUrl} alt={job.companyName || "Company"} className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0" />
            ) : (
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-black text-white flex items-center justify-center text-sm sm:text-base font-bold tracking-wider shrink-0">
                {getCompanyMonogram(job.companyName)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-bold text-[#4A4A48] truncate">{job.companyName || "Company"}</p>
              <h1 className="text-lg sm:text-2xl font-bold text-black leading-tight mt-0.5">{job.title}</h1>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {[
                [handleSave, "Save job", isSaved ? <BookmarkCheck size={15} className="text-black" /> : <Bookmark size={15} className="text-[#4A4A48]" />],
                [handleCopy, "Copy link", copied ? <Check size={15} className="text-green-600" /> : <Link2 size={15} className="text-[#4A4A48]" />],
                [handleShare, "Share", <Share2 size={15} className="text-[#4A4A48]" />],
              ].map(([fn, label, icon]) => (
                <button key={label} type="button" onClick={fn} title={label} aria-label={label}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#EFEFEA] bg-white hover:border-black transition-colors cursor-pointer">
                  {icon}
                </button>
              ))}
            </div>

            {analysis && (
              <div onClick={onMobileViewScore} role={onMobileViewScore ? "button" : undefined} tabIndex={onMobileViewScore ? 0 : undefined}
                className={`min-[800px]:hidden flex flex-col items-end text-right bg-white border border-[#EFEFEA] hover:border-black transition-colors rounded-xl px-2.5 py-1.5 ${onMobileViewScore ? "cursor-pointer" : ""}`}>
                <span className="text-xl font-bold text-black leading-none">{analysis.score}%</span>
                <span className="text-[8.5px] font-bold text-[#4A4A48] mt-1">SCORE · {badgeText}</span>
                {onMobileViewScore && <span className="mt-1 text-[8.5px] font-bold text-[#3B82F6] underline uppercase">VIEW MORE</span>}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3.5 text-xs font-bold text-[#4A4A48]">
          {(job.type || job.jobType) && <span className="flex items-center gap-1.5"><Briefcase size={13} className="text-black shrink-0" />{job.type || job.jobType}</span>}
          {location && <span className="flex items-center gap-1.5"><MapPin size={13} className="text-black shrink-0" />{location}</span>}
          <span className="flex items-center gap-1 text-black"><DollarSign size={13} className="text-black shrink-0" />{formatSalary(job)}</span>
        </div>

        {job.postingMode === "referral" && job.referralContactName && (
          <div className="mt-3 px-3.5 py-2 bg-white border border-[#EFEFEA] rounded-xl text-xs font-bold text-black">
            REFERRED BY {job.referralContactName} · {job.companyName}
          </div>
        )}

        <div className="mt-4">{renderApplyCta(false)}</div>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 rounded-2xl border border-[#EFEFEA] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#EFEFEA]">
          {stats.map(([label, value]) => (
            <div key={label} className="px-4 py-3.5">
              <p className="text-[11px] font-normal text-[#4A4A48] mb-1">{label}</p>
              <p className="text-[13px] font-bold text-black">{value}</p>
            </div>
          ))}
        </div>

        {job.perks?.length > 0 && (
          <div>
            <h2 className="text-[12.5px] font-bold text-black tracking-wide mb-2">BENEFITS & PERKS</h2>
            <div className="flex flex-wrap gap-2">
              {job.perks.map((p) => (
                <span key={p} className="text-[11px] font-bold px-3 py-1 rounded-full border border-[#EFEFEA] bg-white text-black">{p}</span>
              ))}
            </div>
          </div>
        )}

        <div className="text-black normal-case [&_h1]:!text-[14px] [&_h2]:!text-[13.5px] [&_h3]:!text-[13px] [&_h1]:!font-bold [&_h2]:!font-bold [&_h3]:!font-bold [&_h1]:!mb-1.5 [&_h2]:!mb-1.5">
          <DetailSectionsView job={job} variant="detail" />
        </div>

        <div className="pt-4 border-t border-[#EFEFEA]">{renderApplyCta(true)}</div>
      </div>

      {showApplyModal && !isExternal && (
        <JobApplyModal
          job={job}
          onClose={() => setShowApplyModal(false)}
          onApplied={() => { setApplied(true); setShowApplyModal(false); }}
        />
      )}
    </div>
  );
}