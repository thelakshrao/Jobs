"use client";
import { Bookmark, BookmarkCheck, Sparkles } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import { CURRENCIES } from "@/app/employer/dashboard/create-job/constants";

function getSymbol(code) {
  return CURRENCIES.find((c) => c.code === code)?.symbol || code || "";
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
  return null;
}

export function timeAgo(dateStr) {
  if (!dateStr) return null;
  const date =
    typeof dateStr?.toDate === "function"
      ? dateStr.toDate()
      : typeof dateStr?.seconds === "number"
        ? new Date(dateStr.seconds * 1000)
        : new Date(dateStr);
  if (isNaN(date.getTime())) return null;
  const diff = new Date() - date;
  const mins = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "1d ago";
  if (days < 14) return `${days}d ago`;
  if (weeks === 1) return "1w ago";
  if (weeks < 4) return `${weeks}w ago`;
  if (months === 1) return "1mo ago";
  return `${months}mo ago`;
}

export function getCompanyMonogram(name) {
  const clean = (name || "Company").trim();
  const capitals = clean.match(/[A-Z]/g);
  if (capitals && capitals.length >= 2) {
    return `${capitals[0]}${capitals[1]}`;
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function JobCard({
  job,
  isSelected,
  isSaved,
  onClick,
  onSaveToggle,
  reason,
}) {
  const salary = formatSalary(job);
  const posted = timeAgo(job.publishedAt || job.createdAt);
  const location = [job.location, job.targetCountry].filter(Boolean).join(" · ");
  const logoUrl =
    job.companyLogo || job.logoURL || job.logo || job.companyLogoUrl || "";
  const monogram = getCompanyMonogram(job.companyName);

  const snippet =
    job.shortDescription ||
    job.summary ||
    (typeof job.description === "string"
      ? job.description.replace(/<[^>]+>/g, " ").trim()
      : "");

  const handleSave = async (e) => {
    e.stopPropagation();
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

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border p-3.5 min-[1024px]:p-3 min-[1189px]:p-4 cursor-pointer transition-all uppercase bg-[#FCFCFA] ${isSelected
        ? "border-black"
        : "border-[#EFEFEA] hover:border-black/50"
        }`}
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <div className="flex items-start gap-2.5 min-[1189px]:gap-3">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={job.companyName || "Company"}
            className="w-10 h-10 min-[1189px]:w-11 min-[1189px]:h-11 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0"
          />
        ) : (
          <div className="w-10 h-10 min-[1189px]:w-11 min-[1189px]:h-11 rounded-xl bg-[#3B82F6] text-white flex items-center justify-center text-xs min-[1189px]:text-sm font-bold tracking-wider shrink-0">
            {monogram}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <p className="text-[10.5px] min-[1189px]:text-[11.5px] font-bold text-[#4A4A48] truncate">
            {job.companyName || "Company"}
          </p>
          <h3 className="text-[13.5px] min-[1024px]:text-[13px] min-[1189px]:text-[15px] font-bold text-black leading-snug truncate mt-0.5">
            {job.title}
          </h3>
          {location && (
            <p className="text-[10.5px] min-[1189px]:text-[11px] font-normal text-[#4A4A48] truncate mt-0.5">
              {location}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          aria-label={isSaved ? "Unsave job" : "Save job"}
          className="w-7 h-7 min-[1189px]:w-8 min-[1189px]:h-8 flex items-center justify-center rounded-xl border border-[#EFEFEA] bg-white hover:border-black transition-colors shrink-0 cursor-pointer"
        >
          {isSaved ? (
            <BookmarkCheck size={14} className="text-black" />
          ) : (
            <Bookmark size={14} className="text-[#4A4A48]" />
          )}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2.5 min-[1189px]:mt-3">
        {salary && (
          <span className="text-[10px] min-[1189px]:text-[11px] font-bold px-2 min-[1189px]:px-2.5 py-0.5 min-[1189px]:py-1 rounded-full bg-white border border-[#EFEFEA] text-black">
            {salary}
          </span>
        )}
        {(job.jobType || job.type) && (
          <span className="text-[10px] min-[1189px]:text-[11px] font-bold px-2 min-[1189px]:px-2.5 py-0.5 min-[1189px]:py-1 rounded-full bg-white border border-[#EFEFEA] text-black">
            {job.jobType || job.type}
          </span>
        )}
        {(job.experienceLevel || job.workType) && (
          <span className="text-[10px] min-[1189px]:text-[11px] font-bold px-2 min-[1189px]:px-2.5 py-0.5 min-[1189px]:py-1 rounded-full bg-white border border-[#EFEFEA] text-black">
            {job.experienceLevel || job.workType}
          </span>
        )}
      </div>

      {reason && (
        <p className="text-[10.5px] min-[1189px]:text-[11px] font-bold mt-2 min-[1189px]:mt-2.5 flex items-center gap-1 text-[#3B82F6]">
          <Sparkles size={11} className="shrink-0" />
          {reason}
        </p>
      )}

      {snippet && (
        <p className="text-[11px] min-[1189px]:text-[11.5px] font-normal text-[#4A4A48] line-clamp-2 mt-2 min-[1189px]:mt-2.5 leading-relaxed">
          {snippet}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 mt-2.5 min-[1189px]:mt-3 pt-2 min-[1189px]:pt-2.5 border-t border-[#EFEFEA]">
        <span className="text-[10px] min-[1189px]:text-[11px] font-bold text-black truncate">
          {job.urgency === "High"
            ? "EASILY APPLY"
            : job.perks?.[0] || "VERIFIED EMPLOYER"}
        </span>
        {posted && (
          <span className="text-[10px] min-[1189px]:text-[11px] font-normal text-[#4A4A48] shrink-0">
            {posted}
          </span>
        )}
      </div>
    </div>
  );
}