"use client";

export default function DashboardProfileCard({
    profile,
    strengthPercent = 0,
    experiences = [],
    simpleEmployers = [],
}) {
    if (!profile) return null;

    const isSimple = profile.profileType === "simple";
    const about = profile.about || {};

    // Detect active/current workplace across all possible Firestore schemas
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

        // If startDate/from is filled and endDate/to is empty, treat as currently working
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

    const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("");

    return (
        <div
            className="rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] p-5 flex flex-col items-center text-center uppercase"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            {/* Avatar */}
            {profile.photoURL ? (
                <img
                    src={profile.photoURL}
                    alt={displayName}
                    className="w-20 h-20 rounded-2xl object-cover border border-[#ECECE6] mb-3.5"
                />
            ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#3B82F6] text-white flex items-center justify-center text-2xl font-bold border border-[#ECECE6] mb-3.5">
                    {initials || "?"}
                </div>
            )}

            {/* 1. Name */}
            <h3 className="text-[16px] font-bold text-black tracking-wide leading-snug">
                {displayName}
            </h3>

            {/* 2. Occupation / Fresher */}
            <p className="text-[12.5px] font-bold text-[#4A4A48] mt-1">
                {occupation}
            </p>

            {/* 3. Currently Working Company + Website */}
            {companyName && (
                <p className="text-[12px] font-bold text-black mt-1.5 leading-snug break-words">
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

            {/* 4. Profile Strength Number Only */}
            <div className="w-full mt-4 pt-3.5 border-t border-[#ECECE6] flex items-center justify-between px-2">
                <span className="text-[11px] font-bold text-[#4A4A48] tracking-wider">
                    PROFILE STRENGTH
                </span>
                <span className="text-[14px] font-bold text-black">
                    {strengthPercent}%
                </span>
            </div>
        </div>
    );
}