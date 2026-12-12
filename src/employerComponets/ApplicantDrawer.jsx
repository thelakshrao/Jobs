"use client";
import { useState, useEffect } from "react";
import Drawer from "./Drawer";
import {
    X,
    ChevronUp,
    ChevronDown,
    Mail,
    Phone,
    MapPin,
    MessageCircle,
    Check,
    FileText,
    User,
    ExternalLink,
    Send,
    Clock,
    Globe,
    GraduationCap,
    Languages,
    Briefcase,
} from "lucide-react";

const STATUS_OPTIONS = ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"];

// Safely extract text from string or nested object values
function asText(val) {
    if (val === null || val === undefined) return "";
    if (typeof val === "string" || typeof val === "number") return String(val);
    if (Array.isArray(val)) return val.map(asText).filter(Boolean).join(", ");
    if (typeof val === "object") {
        return (
            val.text ||
            val.label ||
            val.name ||
            val.title ||
            val.value ||
            val.summary ||
            val.description ||
            ""
        );
    }
    return "";
}

// Normalize profile fields whether stored flat on users/{uid} or inside a nested object
function normalizeProfile(rawProfile = {}, app = {}) {
    // Handle case where user data is nested inside an object key like profile.experience
    const nested =
        rawProfile.experience &&
            !Array.isArray(rawProfile.experience) &&
            typeof rawProfile.experience === "object"
            ? rawProfile.experience
            : {};

    const merged = { ...nested, ...rawProfile };

    const rawSkills = merged.skills || app.skills || [];
    const skills = Array.isArray(rawSkills)
        ? rawSkills.map(asText).filter(Boolean)
        : [];

    const expSource = Array.isArray(rawProfile.experience)
        ? rawProfile.experience
        : Array.isArray(nested.experience)
            ? nested.experience
            : Array.isArray(app.experience)
                ? app.experience
                : [];

    const eduSource = Array.isArray(merged.education)
        ? merged.education
        : merged.educationLevel
            ? [{ degree: asText(merged.educationLevel) }]
            : [];

    const langSource = Array.isArray(merged.languages)
        ? merged.languages
        : typeof merged.languages === "object" && merged.languages !== null
            ? Object.keys(merged.languages).filter((k) => merged.languages[k])
            : [];

    return {
        name: asText(merged.name || merged.fullName || app.applicantName) || "Applicant",
        photo: asText(merged.photoURL || app.applicantPhotoURL),
        headline: asText(
            merged.headline ||
            merged.title ||
            merged.currentRole ||
            merged.targetRole ||
            merged.freelancerRole ||
            app.headline ||
            app.lastJobTitle,
        ),
        location:
            [asText(merged.city), asText(merged.state), asText(merged.country)]
                .filter(Boolean)
                .join(", ") || asText(app.applicantLocation),
        about: asText(merged.about || merged.bio || merged.description),
        experienceYears:
            merged.experienceYears ?? app.experienceYears ?? "",
        expectedSalary: asText(merged.expectedSalary || app.expectedPay),
        availability: asText(merged.availability || app.noticePeriod),
        skills,
        experience: expSource,
        education: eduSource,
        languages: langSource.map(asText).filter(Boolean),
        slug: asText(merged.slug || app.applicantSlug),
        phone: asText(app.applicantPhone || merged.phone),
        email: asText(app.applicantEmail || merged.email),
        linkedin: asText(merged.linkedin || merged.linkedinUrl),
        github: asText(merged.github || merged.githubUrl),
        portfolio: asText(merged.portfolio || merged.website || merged.portfolioUrl),
    };
}

export default function ApplicantDrawer({
    app,
    matchInfo,
    canManage,
    updatingStatus,
    onClose,
    onNavigate,
    hasPrev,
    hasNext,
    onUpdateStatus,
    onSaveNote,
    onMarkViewed,
    activePanel,
    onSetPanel,
}) {
    const [noteInput, setNoteInput] = useState("");
    const [savingNote, setSavingNote] = useState(false);

    useEffect(() => {
        if (app && !app.applicationViewedAt) {
            onMarkViewed(app.id);
        }
        setNoteInput("");
    }, [app?.id]);

    if (!app) return null;

    const p = normalizeProfile(app.profile, app);
    const whatsappNumber = p.phone.replace(/\D/g, "");
    const canShowContact = app.dataConsent !== false;

    const handleNoteSubmit = async (e) => {
        e.preventDefault();
        if (!noteInput.trim() || savingNote) return;
        setSavingNote(true);
        await onSaveNote(app.id, noteInput.trim());
        setNoteInput("");
        setSavingNote(false);
    };

    const toMillis = (val) => {
        if (!val) return null;
        const d = val?.toDate ? val.toDate() : new Date(val);
        return isNaN(d.getTime()) ? null : d.getTime();
    };

    const formatDate = (val) => {
        const ms = toMillis(val);
        if (!ms) return "";
        return new Date(ms).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };

    const activityEvents = [
        { label: "Applied", raw: app.appliedAt },
        { label: "Viewed", raw: app.applicationViewedAt },
        { label: "Shortlisted", raw: app.shortlistedAt },
        { label: "Interview", raw: app.interviewAt },
        { label: "Hired", raw: app.hiredAt },
        { label: "Rejected", raw: app.rejectedAt },
    ]
        .map((ev) => ({ ...ev, ms: toMillis(ev.raw) }))
        .filter((ev) => ev.ms !== null)
        .sort((a, b) => a.ms - b.ms);

    const getPrimaryAction = () => {
        const st = app.status || "Applied";
        if (st === "Rejected") {
            return { label: "Restore to Applied", target: "Applied", disabled: false };
        }
        if (st === "Shortlisted") {
            return { label: "Move to Interview", target: "Interview", disabled: false };
        }
        if (st === "Interview") {
            return { label: "Mark as Hired", target: "Hired", disabled: false };
        }
        if (st === "Hired") {
            return { label: "Hired ✓", target: "Hired", disabled: true };
        }
        return { label: "Shortlist", target: "Shortlisted", disabled: false };
    };

    const primaryAction = getPrimaryAction();

    return (
        <>
            <Drawer
                open={!!app}
                onClose={onClose}
                right={0}
                width={440}
                zIndex={60}
                isTopMost={!activePanel}
            >
                <div className="px-5 py-4 border-b border-[#ECECE7] bg-white flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {p.photo ? (
                            <img
                                src={p.photo}
                                alt={p.name}
                                className="w-10 h-10 rounded-xl object-cover border border-[#ECECE7] shrink-0"
                            />
                        ) : (
                            <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center font-black text-sm shrink-0">
                                {p.name[0]?.toUpperCase() || "?"}
                            </div>
                        )}
                        <div className="min-w-0">
                            <h2 className="text-base font-black text-black truncate">
                                {p.name}
                            </h2>
                            {p.headline && (
                                <p className="text-xs font-medium text-neutral-500 truncate">
                                    {p.headline}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        <select
                            value={app.status || "Applied"}
                            disabled={!canManage || updatingStatus}
                            onChange={(e) => onUpdateStatus(app.id, e.target.value)}
                            className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-[#ECECE7] bg-[#FCFCFA] text-black focus:outline-none focus:border-[#3B82F6]"
                        >
                            {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                    {st}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={() => onNavigate(-1)}
                            disabled={!hasPrev}
                            title="Previous applicant (K)"
                            className="p-1.5 rounded-lg border border-[#ECECE7] text-neutral-600 hover:bg-[#FCFCFA] disabled:opacity-30"
                        >
                            <ChevronUp size={15} />
                        </button>
                        <button
                            onClick={() => onNavigate(1)}
                            disabled={!hasNext}
                            title="Next applicant (J)"
                            className="p-1.5 rounded-lg border border-[#ECECE7] text-neutral-600 hover:bg-[#FCFCFA] disabled:opacity-30"
                        >
                            <ChevronDown size={15} />
                        </button>
                        <button
                            onClick={onClose}
                            title="Close (Esc)"
                            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-black ml-0.5"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-white">
                    <div>
                        <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">
                            Contact & Location
                        </p>
                        {!canShowContact ? (
                            <div className="px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                                Contact details hidden per applicant privacy consent settings.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-2">
                                {p.phone && (
                                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]">
                                        <div className="flex items-center gap-2 text-xs font-bold text-black">
                                            <Phone size={13} className="text-neutral-400" />
                                            <a href={`tel:${p.phone}`} className="hover:underline">
                                                {p.phone}
                                            </a>
                                        </div>
                                        {whatsappNumber && (
                                            <a
                                                href={`https://wa.me/${whatsappNumber}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                            >
                                                <MessageCircle size={12} /> WhatsApp
                                            </a>
                                        )}
                                    </div>
                                )}
                                {p.email && (
                                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] text-xs font-bold text-black truncate">
                                        <Mail size={13} className="text-neutral-400 shrink-0" />
                                        <a href={`mailto:${p.email}`} className="truncate hover:underline">
                                            {p.email}
                                        </a>
                                    </div>
                                )}
                                {p.location && (
                                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] text-xs font-bold text-neutral-700">
                                        <MapPin size={13} className="text-neutral-400 shrink-0" />
                                        <span>{p.location}</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    {matchInfo && matchInfo.score !== null && matchInfo.checks.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]">
                            <div className="flex items-center justify-between mb-2.5">
                                <p className="text-[10px] font-black text-black uppercase tracking-widest">
                                    Why This Match
                                </p>
                                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[#3B82F6] text-white">
                                    {matchInfo.score}% Match
                                </span>
                            </div>
                            <div className="space-y-1.5">
                                {matchInfo.checks.map((item, idx) => (
                                    <div key={idx} className="flex items-center gap-2 text-xs font-bold">
                                        {item.matched ? (
                                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                                <Check size={10} strokeWidth={3} />
                                            </span>
                                        ) : (
                                            <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                                                <X size={10} strokeWidth={3} />
                                            </span>
                                        )}
                                        <span className={item.matched ? "text-black" : "text-neutral-500"}>
                                            {item.label}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {(p.experience.length > 0 || app.lastJobTitle || app.lastCompany) && (
                        <div>
                            <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">
                                Experience
                            </p>
                            <div className="space-y-2 border-l-2 border-[#ECECE7] ml-2 pl-3.5">
                                {p.experience.length > 0 ? (
                                    p.experience.slice(0, 3).map((exp, i) => (
                                        <div key={i} className="relative">
                                            <span className="w-2 h-2 rounded-full bg-black absolute -left-[19px] top-1.5" />
                                            <p className="text-xs font-black text-black">
                                                {asText(exp.title || exp.role) || "Role"}
                                            </p>
                                            <p className="text-xs font-medium text-neutral-500">
                                                {asText(exp.company)}
                                                {asText(exp.duration) ? ` · ${asText(exp.duration)}` : ""}
                                            </p>
                                        </div>
                                    ))
                                ) : (
                                    <div className="relative">
                                        <span className="w-2 h-2 rounded-full bg-black absolute -left-[19px] top-1.5" />
                                        <p className="text-xs font-black text-black">
                                            {asText(app.lastJobTitle) || "Role"}
                                        </p>
                                        <p className="text-xs font-medium text-neutral-500">
                                            {asText(app.lastCompany)}
                                            {p.experienceYears !== ""
                                                ? ` · ${p.experienceYears} yrs`
                                                : ""}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    <div>
                        <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">
                            Documents & Profile
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            {app.resumeURL && (
                                <button
                                    onClick={() =>
                                        onSetPanel(activePanel === "resume" ? null : "resume")
                                    }
                                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all ${activePanel === "resume"
                                        ? "bg-blue-50/60 border-[#3B82F6] text-black"
                                        : "bg-[#FCFCFA] border-[#ECECE7] hover:bg-neutral-100 text-black"
                                        }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FileText size={15} className="text-[#3B82F6] shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-xs font-black truncate">Resume</p>
                                            <p className="text-[10px] font-medium text-neutral-400">
                                                View details
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            )}

                            <button
                                onClick={() =>
                                    onSetPanel(activePanel === "profile" ? null : "profile")
                                }
                                className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all ${activePanel === "profile"
                                    ? "bg-blue-50/60 border-[#3B82F6] text-black"
                                    : "bg-[#FCFCFA] border-[#ECECE7] hover:bg-neutral-100 text-black"
                                    }`}
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <User size={15} className="text-black shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-xs font-black truncate">Full Profile</p>
                                        <p className="text-[10px] font-medium text-neutral-400">
                                            View details
                                        </p>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">
                            Team Notes (Private)
                        </p>
                        {app.notes?.length > 0 && (
                            <div className="space-y-1.5 mb-2.5">
                                {app.notes.map((n, idx) => (
                                    <div
                                        key={idx}
                                        className="px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] text-xs"
                                    >
                                        <p className="font-medium text-black">{asText(n.text)}</p>
                                        <p className="text-[10px] font-bold text-neutral-400 mt-0.5">
                                            {asText(n.author) || "Team"} · {formatDate(n.createdAt)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <form onSubmit={handleNoteSubmit} className="flex gap-1.5">
                            <input
                                type="text"
                                value={noteInput}
                                onChange={(e) => setNoteInput(e.target.value)}
                                placeholder="Add private note for hiring team..."
                                className="flex-1 text-xs font-medium px-3 py-2 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
                            />
                            <button
                                type="submit"
                                disabled={!noteInput.trim() || savingNote}
                                className="px-3 py-2 rounded-xl bg-black text-white text-xs font-black hover:bg-neutral-800 disabled:opacity-40"
                            >
                                <Send size={13} />
                            </button>
                        </form>
                    </div>
                    {activityEvents.length > 0 && (
                        <div className="pt-2 border-t border-[#ECECE7] space-y-1.5 text-[11px] font-medium text-neutral-500">
                            <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                                Activity
                            </p>
                            {activityEvents.map((ev, i) => (
                                <div key={i} className="flex items-center gap-1.5">
                                    <Clock size={11} className="text-neutral-400" />
                                    <span>
                                        <strong className="text-black">{ev.label}</strong> on{" "}
                                        {formatDate(ev.raw)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="px-5 py-3.5 border-t border-[#ECECE7] bg-[#FCFCFA] flex items-center gap-2 shrink-0">
                    {app.status !== "Rejected" && (
                        <button
                            onClick={() => onUpdateStatus(app.id, "Rejected")}
                            disabled={!canManage || updatingStatus}
                            className="flex-1 py-2.5 px-3 rounded-xl border border-rose-200 bg-white text-rose-600 text-xs font-black hover:bg-rose-50 disabled:opacity-40 transition-colors"
                        >
                            Reject
                        </button>
                    )}

                    {whatsappNumber ? (
                        <a
                            href={`https://wa.me/${whatsappNumber}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 py-2.5 px-3 rounded-xl border border-[#ECECE7] bg-white text-black text-xs font-black text-center hover:bg-neutral-100 transition-colors"
                        >
                            Message
                        </a>
                    ) : p.email ? (
                        <a
                            href={`mailto:${p.email}`}
                            className="flex-1 py-2.5 px-3 rounded-xl border border-[#ECECE7] bg-white text-black text-xs font-black text-center hover:bg-neutral-100 transition-colors"
                        >
                            Message
                        </a>
                    ) : null}

                    <button
                        onClick={() => onUpdateStatus(app.id, primaryAction.target)}
                        disabled={!canManage || updatingStatus || primaryAction.disabled}
                        className="flex-[1.4] py-2.5 px-4 rounded-xl bg-[#3B82F6] text-white text-xs font-black hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-2xs"
                    >
                        {primaryAction.label}
                    </button>
                </div>
            </Drawer>
            <Drawer
                open={!!activePanel}
                onClose={() => onSetPanel(null)}
                right={440}
                width={480}
                zIndex={65}
                isTopMost={!!activePanel}
            >
                <div className="px-5 py-4 border-b border-[#ECECE7] bg-[#FCFCFA] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                        {activePanel === "resume" ? (
                            <FileText size={16} className="text-[#3B82F6]" />
                        ) : (
                            <User size={16} className="text-black" />
                        )}
                        <h3 className="text-sm font-black text-black">
                            {activePanel === "resume"
                                ? `${p.name} — Resume`
                                : `${p.name} — Profile`}
                        </h3>
                    </div>
                    <div className="flex items-center gap-2.5">
                        {activePanel === "resume" && app.resumeURL && (
                            <a
                                href={app.resumeURL}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#3B82F6] hover:underline"
                            >
                                Open Tab <ExternalLink size={12} />
                            </a>
                        )}
                        {activePanel === "profile" && p.slug && (
                            <a
                                href={`/dashboard/${p.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#3B82F6] hover:underline"
                            >
                                Open public profile ↗
                            </a>
                        )}
                        <button
                            onClick={() => onSetPanel(null)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-200 hover:text-black"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-white">
                    {activePanel === "resume" && app.resumeURL && (
                        <iframe
                            src={app.resumeURL}
                            title="Applicant Resume"
                            className="w-full h-full min-h-[600px] border-0"
                        />
                    )}

                    {activePanel === "profile" && (
                        <div className="p-5 space-y-5">
                            <div className="flex items-center gap-3.5 pb-4 border-b border-[#ECECE7]">
                                {p.photo ? (
                                    <img
                                        src={p.photo}
                                        alt=""
                                        className="w-14 h-14 rounded-2xl object-cover border border-[#ECECE7]"
                                    />
                                ) : (
                                    <div className="w-14 h-14 rounded-2xl bg-black text-white flex items-center justify-center text-lg font-black">
                                        {p.name[0]?.toUpperCase() || "?"}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <h4 className="text-base font-black text-black">{p.name}</h4>
                                    {p.headline && (
                                        <p className="text-xs font-semibold text-neutral-600 mt-0.5">
                                            {p.headline}
                                        </p>
                                    )}
                                    {p.location && (
                                        <p className="text-xs font-medium text-neutral-400 flex items-center gap-1 mt-1">
                                            <MapPin size={11} /> {p.location}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {(p.experienceYears !== "" || p.expectedSalary || p.availability) && (
                                <div className="flex flex-wrap gap-2">
                                    {p.experienceYears !== "" && (
                                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-black">
                                            <Briefcase size={12} /> {p.experienceYears} yrs exp
                                        </span>
                                    )}
                                    {p.expectedSalary && (
                                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-black">
                                            Expected: {p.expectedSalary}
                                        </span>
                                    )}
                                    {p.availability && (
                                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-neutral-700">
                                            {p.availability}
                                        </span>
                                    )}
                                </div>
                            )}
                            {p.about && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-1.5">
                                        About
                                    </p>
                                    <p className="text-xs font-medium text-neutral-700 leading-relaxed whitespace-pre-line">
                                        {p.about}
                                    </p>
                                </div>
                            )}
                            {p.skills.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                                        Skills
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {p.skills.map((s, idx) => (
                                            <span
                                                key={`${s}-${idx}`}
                                                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-black"
                                            >
                                                {s}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {p.experience.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                                        Work Experience
                                    </p>
                                    <div className="space-y-3">
                                        {p.experience.map((exp, idx) => (
                                            <div
                                                key={idx}
                                                className="p-3 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]"
                                            >
                                                <p className="text-xs font-black text-black">
                                                    {asText(exp.title || exp.role) || "Role"}
                                                </p>
                                                {asText(exp.company) && (
                                                    <p className="text-xs font-semibold text-neutral-600">
                                                        {asText(exp.company)}
                                                    </p>
                                                )}
                                                {(asText(exp.duration) || asText(exp.startDate)) && (
                                                    <p className="text-[11px] font-medium text-neutral-400 mt-0.5">
                                                        {asText(exp.duration) ||
                                                            `${asText(exp.startDate)} – ${asText(exp.endDate) || "Present"}`}
                                                    </p>
                                                )}
                                                {asText(exp.description) && (
                                                    <p className="text-xs font-medium text-neutral-600 mt-1.5">
                                                        {asText(exp.description)}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {p.education.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                                        Education
                                    </p>
                                    <div className="space-y-2">
                                        {p.education.map((edu, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]"
                                            >
                                                <GraduationCap size={14} className="text-neutral-500 mt-0.5 shrink-0" />
                                                <div>
                                                    <p className="text-xs font-black text-black">
                                                        {asText(edu.degree || edu.title)}
                                                    </p>
                                                    {(asText(edu.institution || edu.school) || asText(edu.year)) && (
                                                        <p className="text-xs font-medium text-neutral-600">
                                                            {asText(edu.institution || edu.school)}
                                                            {asText(edu.year) ? ` · ${asText(edu.year)}` : ""}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {p.languages.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                                        Languages
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {p.languages.map((lang, idx) => (
                                            <span
                                                key={`${lang}-${idx}`}
                                                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] text-neutral-700"
                                            >
                                                <Languages size={11} />
                                                {lang}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {(p.linkedin || p.github || p.portfolio) && (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-400 mb-2">
                                        Links
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {[
                                            { label: "LinkedIn", url: p.linkedin },
                                            { label: "GitHub", url: p.github },
                                            { label: "Portfolio", url: p.portfolio },
                                        ]
                                            .filter((l) => l.url)
                                            .map((l) => (
                                                <a
                                                    key={l.label}
                                                    href={l.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg border border-[#ECECE7] bg-[#FCFCFA] text-black hover:border-[#3B82F6]"
                                                >
                                                    <Globe size={12} /> {l.label} ↗
                                                </a>
                                            ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </Drawer>
        </>
    );
}