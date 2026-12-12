"use client";
import Link from "next/link";
import Drawer from "./Drawer";
import DetailSectionsView from "@/components/jobs/DetailSectionsView";
import { CURRENCIES } from "@/app/employer/dashboard/create-job/constants";
import { X, Pencil, Users } from "lucide-react";

const STATUS_STYLE = {
    Open: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Paused: "bg-amber-50 text-amber-800 border-amber-200",
    Closed: "bg-rose-50 text-rose-700 border-rose-200",
    Draft: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

function getCurrencySymbol(code = "INR") {
    const found = Array.isArray(CURRENCIES)
        ? CURRENCIES.find((c) => c.code === code || c.value === code)
        : CURRENCIES?.[code];
    return found?.symbol || (code === "INR" ? "₹" : `${code} `);
}

function formatRolePay(job) {
    if (!job) return "";
    const sym = getCurrencySymbol(job.currencies?.[0] || "INR");
    const unit = job.payUnit || job.salaryUnit || "";
    const unitSuffix = unit ? ` ${unit}` : "";

    if (job.payStructure === "Negotiable") return "Negotiable";
    if (job.payStructure === "Salary Range" && job.salaryMin && job.salaryMax) {
        return `${sym}${Number(job.salaryMin).toLocaleString()} – ${sym}${Number(job.salaryMax).toLocaleString()}${unitSuffix}`;
    }
    if (job.payStructure === "Fixed" && job.fixedSalary) {
        return `${sym}${Number(job.fixedSalary).toLocaleString()}${unitSuffix}`;
    }
    if (job.payStructure === "Hourly" && job.hourlyRate) {
        return `${sym}${job.hourlyRate} / hr`;
    }
    return "";
}

function formatDateWithDaysLeft(val, includeDaysLeft = false) {
    if (!val) return "";
    const d = val?.toDate ? val.toDate() : new Date(val);
    if (isNaN(d.getTime())) return String(val);
    const formatted = d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    if (!includeDaysLeft) return formatted;
    const days = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (days > 0) return `${formatted} (${days} days left)`;
    if (days === 0) return `${formatted} (Ends today)`;
    return `${formatted} (Expired)`;
}

export default function JobDetailsDrawer({
    open,
    job,
    applicantCount = 0,
    onClose,
}) {
    if (!open || !job) return null;

    const isLegacy = job.type === "project";
    const isSkilled = job.hiringTrack === "skilled";
    const status = job.status || "Open";

    const locationStr = [job.city, job.state, job.country || job.targetCountry]
        .filter(Boolean)
        .join(", ") || job.location || "";

    const contactMethods = Array.isArray(job.contactMethods)
        ? job.contactMethods.join(", ")
        : job.contactMethods || "";

    const summaryRows = [
        { label: "Location", value: locationStr },
        { label: "Work Mode", value: job.workMode },
        { label: "Job Type", value: job.jobType || (!isLegacy ? job.type : "") },
        { label: "Vacancies", value: job.vacancies },
        { label: "Compensation", value: formatRolePay(job) },
        { label: "Experience Level", value: job.experienceLevel },
        { label: "Education", value: job.education },
        { label: "Notice Period", value: job.noticePeriod },
        {
            label: "Posted Date",
            value: formatDateWithDaysLeft(job.postedAt || job.createdAt),
        },
        {
            label: "Application Deadline",
            value: formatDateWithDaysLeft(job.applicationDeadline, true),
        },
        {
            label: "Start Date",
            value: formatDateWithDaysLeft(job.jobStartDate),
        },
        { label: "Urgency", value: job.urgency },
        { label: "Contact Methods", value: contactMethods },
        { label: "Contact Phone", value: job.contactPhone },
    ].filter((r) => r.value !== undefined && r.value !== null && String(r.value).trim() !== "");

    const skilledRows =
        isSkilled && job.skilled
            ? [
                { label: "Worker Type", value: job.skilled.workerType },
                { label: "Engagement", value: job.skilled.engagement },
                { label: "Shift", value: job.skilled.shift },
                { label: "Duration", value: job.skilled.duration },
                { label: "Experience", value: job.skilled.experience },
                {
                    label: "Documents",
                    value: Array.isArray(job.skilled.documents)
                        ? job.skilled.documents.join(", ")
                        : job.skilled.documents,
                },
                {
                    label: "Facilities",
                    value: Array.isArray(job.skilled.facilities)
                        ? job.skilled.facilities.join(", ")
                        : job.skilled.facilities,
                },
            ].filter((r) => r.value !== undefined && r.value !== null && String(r.value).trim() !== "")
            : [];

    return (
        <Drawer open={open} onClose={onClose} right={0} width={500} zIndex={60} isTopMost={true}>
            <div className="px-5 py-4 border-b border-[#ECECE7] bg-white flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${STATUS_STYLE[status] || STATUS_STYLE.Open
                                }`}
                        >
                            {status}
                        </span>
                        {isLegacy && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-[#ECECE7]">
                                Legacy
                            </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500">
                            <Users size={11} /> {applicantCount} applicant{applicantCount !== 1 ? "s" : ""}
                        </span>
                    </div>
                    <h2 className="text-lg font-black text-black leading-snug">
                        {job.title || "Untitled Role"}
                    </h2>
                </div>

                <button
                    onClick={onClose}
                    className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-black shrink-0"
                >
                    <X size={16} />
                </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-white">
                {summaryRows.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                        {summaryRows.map((row) => (
                            <div
                                key={row.label}
                                className="px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]"
                            >
                                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                    {row.label}
                                </p>
                                <p className="text-xs font-black text-black mt-0.5 break-words">
                                    {String(row.value)}
                                </p>
                            </div>
                        ))}
                    </div>
                )}

                {skilledRows.length > 0 && (
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                            Skilled Role Specifications
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            {skilledRows.map((row) => (
                                <div
                                    key={row.label}
                                    className="px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]"
                                >
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                        {row.label}
                                    </p>
                                    <p className="text-xs font-black text-black mt-0.5 break-words">
                                        {String(row.value)}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {job.skills?.length > 0 && (
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                            Skills
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {job.skills.map((skill) => (
                                <span
                                    key={skill}
                                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-black"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {job.perks?.length > 0 && (
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                            Perks & Benefits
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {job.perks.map((perk) => (
                                <span
                                    key={perk}
                                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-neutral-700"
                                >
                                    {perk}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                <div className="pt-2 border-t border-[#ECECE7]">
                    <DetailSectionsView job={job} variant="drawer" />
                </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#ECECE7] bg-[#FCFCFA] flex items-center justify-end gap-2 shrink-0">
                <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl border border-[#ECECE7] bg-white text-xs font-black text-black hover:bg-neutral-50"
                >
                    Close
                </button>
                {!isLegacy && (
                    <Link
                        href={`/employer/dashboard/create-job?draftId=${job.id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B82F6] text-white text-xs font-black hover:bg-blue-600"
                    >
                        <Pencil size={12} /> Edit job
                    </Link>
                )}
            </div>
        </Drawer>
    );
}