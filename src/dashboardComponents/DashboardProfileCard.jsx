"use client";
import Link from "next/link";
import { CheckCircle2, MapPin } from "lucide-react";

export default function DashboardProfileCard({
    profile,
    strengthPercent = 0,
    experiences = [],
    simpleEmployers = [],
    variant = "default",
}) {
    if (!profile) return null;

    const isSimple = profile.profileType === "simple";
    const about = profile.about || {};

    const isCurrentEntry = (item) => {
        if (!item || typeof item !== "object") return false;
        if (
            item.currentlyWorking === true ||
            item.isCurrent === true ||
            item.current === true ||
            item.present === true
        ) {
            return true;
        }
        const endStr = String(
            item.endDate || item.to || item.end || item.years || ""
        )
            .trim()
            .toLowerCase();

        if (
            endStr === "present" ||
            endStr === "current" ||
            endStr === "currently working" ||
            endStr.includes("present") ||
            endStr.includes("current")
        ) {
            return true;
        }

        const hasStart = Boolean(
            item.startDate || item.from || item.start || item.startYear
        );
        const hasEnd = Boolean(item.endDate || item.to || item.end || item.endYear);
        if (hasStart && !hasEnd) return true;

        return false;
    };

    const currentExp = !isSimple
        ? experiences.find(isCurrentEntry)
        : simpleEmployers.find(isCurrentEntry);

    const companyName =
        currentExp?.company ||
        currentExp?.companyName ||
        currentExp?.organization ||
        currentExp?.employer ||
        profile.currentCompany ||
        about.currentCompany ||
        "";

    const rawWebsite =
        currentExp?.website ||
        currentExp?.companyWebsite ||
        currentExp?.companyUrl ||
        currentExp?.link ||
        currentExp?.url ||
        profile.companyWebsite ||
        about.companyWebsite ||
        "";

    const displayWebsite = rawWebsite
        .replace(/^https?:\/\//i, "")
        .replace(/\/$/, "");
    const hrefWebsite = rawWebsite
        ? /^https?:\/\//i.test(rawWebsite)
            ? rawWebsite
            : `https://${rawWebsite}`
        : "";

    const displayName =
        profile.name ||
        `${profile.firstName || ""} ${profile.lastName || ""}`.trim() ||
        "USER";

    const occupation =
        profile.title ||
        about.currentRole ||
        currentExp?.role ||
        currentExp?.title ||
        profile.freelanceRole ||
        (Array.isArray(profile.lookingForRoles) && profile.lookingForRoles[0]) ||
        "FRESHER";

    const location = [
        profile.city || profile.location || about.city || about.location,
        profile.state || about.state,
        profile.country || about.country,
    ]
        .filter(Boolean)
        .join(", ");

    const photoUrl =
        profile.photoURL ||
        profile.profilePicture ||
        profile.profilePhoto ||
        profile.photo ||
        "";

    const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("");

    const fontStyle = { fontFamily: "Arial, Helvetica, sans-serif" };

    if (variant === "mini") {
        return (
            <Link
                href="/dashboard/profile"
                className="flex items-center gap-2.5 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black px-3 py-2.5 transition-colors"
                style={fontStyle}
            >
                {photoUrl ? (
                    <img
                        src={photoUrl}
                        alt={displayName}
                        className="w-10 h-10 rounded-full object-cover border border-[#EFEFEA] bg-white shrink-0"
                    />
                ) : (
                    <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center text-sm font-bold shrink-0">
                        {initials || "?"}
                    </div>
                )}
                <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-black truncate">
                        {displayName}
                    </p>
                    <p className="text-[11px] font-bold text-[#3B82F6] truncate">
                        {occupation}
                    </p>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-[9px] font-bold text-[#4A4A48] uppercase tracking-wider">
                        STRENGTH
                    </p>
                    <p className="text-[12px] font-bold text-black">
                        {strengthPercent}%
                    </p>
                </div>
            </Link>
        );
    }

    const wave = (
        <svg
            aria-hidden="true"
            viewBox="0 0 320 80"
            fill="none"
            className="absolute inset-0 w-full h-full object-cover"
        >
            <path
                d="M -10 55 C 50 45, 110 15, 180 20 C 240 25, 275 55, 330 35"
                stroke="#3B82F6"
                strokeOpacity="0.45"
                strokeWidth="14"
                strokeLinecap="round"
            />
        </svg>
    );

    if (variant === "wide") {
        return (
            <Link
                href="/dashboard/profile"
                className="block rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black overflow-hidden transition-colors"
                style={fontStyle}
            >
                <div className="h-12 bg-black relative overflow-hidden">{wave}</div>

                <div className="px-4 pb-4 -mt-7 relative z-10">
                    <div className="flex items-end justify-between gap-2">
                        <div className="p-1 rounded-full bg-[#FCFCFA] shrink-0">
                            {photoUrl ? (
                                <img
                                    src={photoUrl}
                                    alt={displayName}
                                    className="w-12 h-12 rounded-full object-cover border border-[#EFEFEA] bg-white"
                                />
                            ) : (
                                <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center text-base font-bold border border-[#EFEFEA]">
                                    {initials || "?"}
                                </div>
                            )}
                        </div>

                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[9.5px] font-bold text-black uppercase tracking-wider shrink-0">
                            <CheckCircle2 size={11} className="text-[#3B82F6]" />
                            ACTIVE PROFILE
                        </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-bold text-black truncate min-w-0">
                            {displayName}
                        </span>
                        {location && (
                            <span className="flex items-center gap-1 text-[11px] font-normal text-[#4A4A48] min-w-0 max-w-[55%]">
                                <MapPin size={11} className="shrink-0 text-black" />
                                <span className="truncate">{location}</span>
                            </span>
                        )}
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-3">
                        <p className="text-[12px] font-bold text-[#3B82F6] truncate min-w-0">
                            {occupation}
                        </p>
                        <span className="shrink-0 flex items-center gap-1.5 text-[10px] font-bold text-[#4A4A48] uppercase tracking-wider">
                            PROFILE STRENGTH
                            <span className="text-[12px] text-black tracking-normal">
                                {strengthPercent}%
                            </span>
                        </span>
                    </div>
                </div>
            </Link>
        );
    }

    const compact = variant === "compact";

    return (
        <div
            className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] overflow-hidden"
            style={fontStyle}
        >
            <div
                className={`bg-black relative overflow-hidden ${compact ? "h-11" : "h-16"
                    }`}
            >
                {wave}
            </div>

            <div
                className={`relative z-10 ${compact ? "px-3.5 pb-3.5 -mt-6" : "px-5 pb-5 -mt-8"
                    }`}
            >
                <div className="flex items-end justify-between gap-2">
                    <div className="p-1 rounded-full bg-[#FCFCFA] shrink-0">
                        {photoUrl ? (
                            <img
                                src={photoUrl}
                                alt={displayName}
                                className={`rounded-full object-cover border border-[#EFEFEA] bg-white ${compact ? "w-11 h-11" : "w-14 h-14"
                                    }`}
                            />
                        ) : (
                            <div
                                className={`rounded-full bg-black text-white flex items-center justify-center font-bold border border-[#EFEFEA] ${compact ? "w-11 h-11 text-sm" : "w-14 h-14 text-lg"
                                    }`}
                            >
                                {initials || "?"}
                            </div>
                        )}
                    </div>

                    <span
                        className={`inline-flex items-center gap-1 rounded-full bg-white border border-[#EFEFEA] font-bold text-black uppercase tracking-wider shrink-0 ${compact ? "px-2 py-0.5 text-[8.5px]" : "px-2.5 py-1 text-[10px]"
                            }`}
                    >
                        <CheckCircle2
                            size={compact ? 10 : 12}
                            className="text-[#3B82F6]"
                        />
                        ACTIVE PROFILE
                    </span>
                </div>

                <div className={compact ? "mt-2" : "mt-2.5"}>
                    <Link
                        href="/dashboard/profile"
                        className={`font-bold text-black hover:text-[#3B82F6] transition-colors block truncate ${compact ? "text-[13.5px]" : "text-[16px]"
                            }`}
                    >
                        {displayName}
                    </Link>

                    <p
                        className={`font-bold text-[#3B82F6] mt-0.5 truncate ${compact ? "text-[11px]" : "text-[12.5px]"
                            }`}
                    >
                        {occupation}
                    </p>

                    {!compact && companyName && (
                        <p className="text-[11.5px] font-bold text-black mt-1 leading-snug break-words">
                            @ {companyName}
                            {displayWebsite && (
                                <>
                                    {" "}
                                    (
                                    <a
                                        href={hrefWebsite}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[#3B82F6] hover:underline lowercase"
                                    >
                                        {displayWebsite}
                                    </a>
                                    )
                                </>
                            )}
                        </p>
                    )}

                    {location && (
                        <p
                            className={`font-normal text-[#4A4A48] mt-1 flex items-center gap-1 truncate ${compact ? "text-[10.5px]" : "text-[11.5px]"
                                }`}
                        >
                            <MapPin
                                size={compact ? 11 : 12}
                                className="shrink-0 text-black"
                            />
                            <span className="truncate">{location}</span>
                        </p>
                    )}
                </div>

                <div
                    className={`border-t border-[#EFEFEA] flex items-center justify-between ${compact ? "mt-2.5 pt-2" : "mt-3.5 pt-3"
                        }`}
                >
                    <span
                        className={`font-bold text-[#4A4A48] uppercase tracking-wider ${compact ? "text-[9.5px]" : "text-[10.5px]"
                            }`}
                    >
                        PROFILE STRENGTH
                    </span>
                    <span
                        className={`font-bold text-black ${compact ? "text-[12px]" : "text-[13px]"
                            }`}
                    >
                        {strengthPercent}%
                    </span>
                </div>

                <div
                    className={`border-t border-[#EFEFEA] flex items-center gap-2 ${compact ? "mt-2.5 pt-2.5" : "mt-3.5 pt-3"
                        }`}
                >
                    <Link
                        href="/dashboard/profile"
                        className={`flex-1 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black font-bold uppercase tracking-wider text-center transition-colors ${compact ? "py-1.5 px-2 text-[10px]" : "py-2 px-3 text-[11px]"
                            }`}
                    >
                        {compact ? "PROFILE" : "VIEW PROFILE"}
                    </Link>
                    <Link
                        href="/dashboard/saved-jobs"
                        className={`rounded-full bg-white text-black border border-[#EFEFEA] hover:border-black font-bold uppercase tracking-wider text-center transition-colors ${compact
                                ? "flex-1 py-1.5 px-2 text-[10px]"
                                : "py-2 px-3.5 text-[11px]"
                            }`}
                    >
                        MY JOBS
                    </Link>
                </div>
            </div>
        </div>
    );
}