"use client";
import Link from "next/link";
import { CheckCircle2, MapPin } from "lucide-react";

const font = { fontFamily: "Arial, Helvetica, sans-serif" };
const first = (...values) => values.find(Boolean) || "";

const isCurrent = (e) => {
    if (!e || typeof e !== "object") return false;
    if ([e.currentlyWorking, e.isCurrent, e.current, e.present].includes(true)) return true;
    const end = String(e.endDate || e.to || e.end || e.years || "").toLowerCase();
    if (end.includes("present") || end.includes("current")) return true;
    return Boolean(e.startDate || e.from || e.start || e.startYear) && !(e.endDate || e.to || e.end || e.endYear);
};

const Avatar = ({ photo, name, initials, size, plain }) =>
    photo ? (
        <img src={photo} alt={name} className={`${size} rounded-full object-cover border border-[#EFEFEA] bg-white shrink-0`} />
    ) : (
        <div className={`${size} rounded-full bg-black text-white flex items-center justify-center font-bold shrink-0 ${plain ? "" : "border border-[#EFEFEA]"}`}>
            {initials || "?"}
        </div>
    );

const Wave = () => (
    <svg aria-hidden="true" viewBox="0 0 320 80" fill="none" className="absolute inset-0 w-full h-full object-cover">
        <path d="M -10 55 C 50 45, 110 15, 180 20 C 240 25, 275 55, 330 35" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="14" strokeLinecap="round" />
    </svg>
);

const ActiveBadge = ({ cls, icon }) => (
    <span className={`inline-flex items-center gap-1 rounded-full bg-white border border-[#EFEFEA] font-bold text-black uppercase tracking-wider shrink-0 ${cls}`}>
        <CheckCircle2 size={icon} className="text-[#3B82F6]" />
        ACTIVE PROFILE
    </span>
);

export default function DashboardProfileCard({ profile, strengthPercent = 0, experiences = [], simpleEmployers = [], variant = "default" }) {
    if (!profile) return null;

    const about = profile.about || {};
    const current = (profile.profileType === "simple" ? simpleEmployers : experiences).find(isCurrent);
    const company = first(current?.company, current?.companyName, current?.organization, current?.employer, profile.currentCompany, about.currentCompany);
    const site = first(current?.website, current?.companyWebsite, current?.companyUrl, current?.link, current?.url, profile.companyWebsite, about.companyWebsite);
    const siteLabel = site.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    const siteHref = /^https?:\/\//i.test(site) ? site : `https://${site}`;
    const name = first(profile.name, `${profile.firstName || ""} ${profile.lastName || ""}`.trim(), "USER");
    const occupation = first(
        profile.title, about.currentRole, current?.role, current?.title, profile.freelanceRole,
        Array.isArray(profile.lookingForRoles) && profile.lookingForRoles[0], "FRESHER"
    );
    const location = [
        profile.city || profile.location || about.city || about.location,
        profile.state || about.state,
        profile.country || about.country,
    ].filter(Boolean).join(", ");
    const photo = first(profile.photoURL, profile.profilePicture, profile.profilePhoto, profile.photo);
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
    const avatar = (size, plain) => <Avatar photo={photo} name={name} initials={initials} size={size} plain={plain} />;

    if (variant === "mini") {
        return (
            <Link href="/dashboard/profile" className="flex items-center gap-2.5 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black px-3 py-2.5 transition-colors" style={font}>
                {avatar("w-10 h-10 text-sm", true)}
                <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-black truncate">{name}</p>
                    <p className="text-[11px] font-bold text-[#3B82F6] truncate">{occupation}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-[9px] font-bold text-[#4A4A48] uppercase tracking-wider">STRENGTH</p>
                    <p className="text-[12px] font-bold text-black">{strengthPercent}%</p>
                </div>
            </Link>
        );
    }

    if (variant === "wide") {
        return (
            <Link href="/dashboard/profile" className="block rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black overflow-hidden transition-colors" style={font}>
                <div className="h-12 bg-black relative overflow-hidden"><Wave /></div>
                <div className="px-4 pb-4 -mt-7 relative z-10">
                    <div className="flex items-end justify-between gap-2">
                        <div className="p-1 rounded-full bg-[#FCFCFA] shrink-0">{avatar("w-12 h-12 text-base")}</div>
                        <ActiveBadge cls="px-2 py-0.5 text-[9.5px]" icon={11} />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-bold text-black truncate min-w-0">{name}</span>
                        {location && (
                            <span className="flex items-center gap-1 text-[11px] font-normal text-[#4A4A48] min-w-0 max-w-[55%]">
                                <MapPin size={11} className="shrink-0 text-black" />
                                <span className="truncate">{location}</span>
                            </span>
                        )}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-3">
                        <p className="text-[12px] font-bold text-[#3B82F6] truncate min-w-0">{occupation}</p>
                        <span className="shrink-0 flex items-center gap-1.5 text-[10px] font-bold text-[#4A4A48] uppercase tracking-wider">
                            PROFILE STRENGTH <span className="text-[12px] text-black tracking-normal">{strengthPercent}%</span>
                        </span>
                    </div>
                </div>
            </Link>
        );
    }

    const c = variant === "compact";
    const pick = (small, big) => (c ? small : big);

    return (
        <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] overflow-hidden" style={font}>
            <div className={`bg-black relative overflow-hidden ${pick("h-11", "h-16")}`}><Wave /></div>
            <div className={`relative z-10 ${pick("px-3.5 pb-3.5 -mt-6", "px-5 pb-5 -mt-8")}`}>
                <div className="flex items-end justify-between gap-2">
                    <div className="p-1 rounded-full bg-[#FCFCFA] shrink-0">{avatar(pick("w-11 h-11 text-sm", "w-14 h-14 text-lg"))}</div>
                    <ActiveBadge cls={pick("px-2 py-0.5 text-[8.5px]", "px-2.5 py-1 text-[10px]")} icon={pick(10, 12)} />
                </div>

                <div className={pick("mt-2", "mt-2.5")}>
                    <Link href="/dashboard/profile" className={`font-bold text-black hover:text-[#3B82F6] transition-colors block truncate ${pick("text-[13.5px]", "text-[16px]")}`}>
                        {name}
                    </Link>
                    <p className={`font-bold text-[#3B82F6] mt-0.5 truncate ${pick("text-[11px]", "text-[12.5px]")}`}>{occupation}</p>
                    {!c && company && (
                        <p className="text-[11.5px] font-bold text-black mt-1 leading-snug break-words">
                            @ {company}
                            {siteLabel && (
                                <> (<a href={siteHref} target="_blank" rel="noopener noreferrer" className="text-[#3B82F6] hover:underline lowercase">{siteLabel}</a>)</>
                            )}
                        </p>
                    )}
                    {location && (
                        <p className={`font-normal text-[#4A4A48] mt-1 flex items-center gap-1 truncate ${pick("text-[10.5px]", "text-[11.5px]")}`}>
                            <MapPin size={pick(11, 12)} className="shrink-0 text-black" />
                            <span className="truncate">{location}</span>
                        </p>
                    )}
                </div>

                <div className={`border-t border-[#EFEFEA] flex items-center justify-between ${pick("mt-2.5 pt-2", "mt-3.5 pt-3")}`}>
                    <span className={`font-bold text-[#4A4A48] uppercase tracking-wider ${pick("text-[9.5px]", "text-[10.5px]")}`}>PROFILE STRENGTH</span>
                    <span className={`font-bold text-black ${pick("text-[12px]", "text-[13px]")}`}>{strengthPercent}%</span>
                </div>

                <div className={`border-t border-[#EFEFEA] flex items-center gap-2 ${pick("mt-2.5 pt-2.5", "mt-3.5 pt-3")}`}>
                    <Link href="/dashboard/profile" className={`flex-1 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black font-bold uppercase tracking-wider text-center transition-colors ${pick("py-1.5 px-2 text-[10px]", "py-2 px-3 text-[11px]")}`}>
                        {pick("PROFILE", "VIEW PROFILE")}
                    </Link>
                    <Link href="/dashboard/saved-jobs" className={`rounded-full bg-white text-black border border-[#EFEFEA] hover:border-black font-bold uppercase tracking-wider text-center transition-colors ${pick("flex-1 py-1.5 px-2 text-[10px]", "py-2 px-3.5 text-[11px]")}`}>
                        MY JOBS
                    </Link>
                </div>
            </div>
        </div>
    );
}