"use client";

import { useState } from "react";
import {
  IoCheckmarkCircle,
  IoEllipseOutline,
  IoChevronDownOutline,
  IoChevronUpOutline,
  IoPersonOutline,
  IoDocumentTextOutline,
  IoBulbOutline,
  IoBriefcaseOutline,
  IoSchoolOutline,
  IoLinkOutline,
  IoCloudUploadOutline,
} from "react-icons/io5";

const BRAND_BLUE = "#3B82F6";
const BRAND_OFFWHITE = "#FCFCFA";
const BRAND_BLACK = "#141413";

export const STRENGTH_ITEMS = [
  { key: "basicInfo", label: "Basic info filled", Icon: IoPersonOutline },
  {
    key: "about",
    label: "About section complete",
    Icon: IoDocumentTextOutline,
  },
  { key: "skills", label: "Skills added", Icon: IoBulbOutline },
  {
    key: "experience",
    label: "Work experience added",
    Icon: IoBriefcaseOutline,
  },
  { key: "education", label: "Education added", Icon: IoSchoolOutline },
  { key: "links", label: "Social / portfolio links", Icon: IoLinkOutline },
  { key: "resume", label: "Resume uploaded", Icon: IoCloudUploadOutline },
  {
    key: "desiredRoles",
    label: "Desired roles selected",
    Icon: IoBriefcaseOutline,
  },
];

function StrengthBar({ percent }) {
  const segments = ["LOW", "MEDIUM", "GOOD", "STRONG"];

  return (
    <div className="w-full">
      <div
        className="flex gap-1 rounded-full overflow-hidden p-0.5"
        style={{ backgroundColor: "#FFFFFF", border: "1px solid #ECECE6" }}
      >
        {segments.map((_, i) => {
          const segStart = i * 25;
          const fill = Math.min(
            100,
            Math.max(0, ((percent - segStart) / 25) * 100)
          );
          return (
            <div
              key={i}
              className="flex-1 h-2 rounded-full relative overflow-hidden"
              style={{ backgroundColor: "#ECECE6" }}
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-all duration-700"
                style={{
                  width: `${fill}%`,
                  backgroundColor: BRAND_BLUE,
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex justify-between mt-1.5 px-0.5">
        {segments.map((lbl, i) => {
          const active = percent >= (i + 1) * 25;
          return (
            <div key={lbl} className="flex items-center gap-1">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{
                  backgroundColor: active ? BRAND_BLUE : "#D4D4CE",
                }}
              />
              <span
                className="text-[9px] font-bold tracking-wider uppercase"
                style={{ color: active ? BRAND_BLACK : "#8A8A84" }}
              >
                {lbl}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ProfileStrength({
  completedItems = {},
  isGraduate = true,
  mobileOnly = false,
  onImprove,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isFresher = completedItems.fresher === true;

  const activeItems = STRENGTH_ITEMS.map((item) => {
    if (item.key === "experience" && isFresher) {
      return {
        ...item,
        label: "Fresher / Student",
        Icon: IoPersonOutline,
      };
    }
    return item;
  });

  const doneCount = activeItems.filter((i) => completedItems[i.key]).length;
  const total = activeItems.length;
  const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  const tierLabel =
    percent === 100
      ? "COMPLETE"
      : percent >= 75
        ? "STRONG"
        : percent >= 50
          ? "GOOD"
          : percent >= 25
            ? "MEDIUM"
            : "GETTING STARTED";

  const CheckList = ({ small = false }) => (
    <div className="w-full flex flex-col gap-2.5">
      <p
        className={`font-medium text-[#7A7A75] mb-0.5 ${small ? "text-[11px]" : "text-xs"
          }`}
      >
        {percent === 100
          ? "Your profile is fully complete!"
          : "Complete all fields to boost your profile"}
      </p>
      {activeItems.map(({ label: lbl, key, Icon }) => {
        const done = !!completedItems[key];
        return (
          <div key={key} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                size={small ? 13 : 15}
                color={done ? BRAND_BLUE : "#9A9A94"}
                style={{ flexShrink: 0 }}
              />
              <span
                className={`${small ? "text-xs" : "text-[13px]"} font-medium truncate`}
                style={{ color: done ? BRAND_BLACK : "#6E6E6A" }}
              >
                {lbl}
              </span>
            </div>
            {done ? (
              <IoCheckmarkCircle size={small ? 16 : 19} color={BRAND_BLUE} />
            ) : (
              <IoEllipseOutline size={small ? 16 : 19} color="#D4D4CE" />
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {!mobileOnly && (
        <div
          className="hidden lg:block rounded-[24px] p-6 w-full"
          style={{
            backgroundColor: BRAND_OFFWHITE,
            border: "1px solid #ECECE6",
            boxShadow: "0 2px 14px rgba(15,23,42,0.03)",
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <h3
              className="text-[15px] font-bold"
              style={{ color: BRAND_BLACK }}
            >
              Profile Strength
            </h3>
            <span
              className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: "#FFFFFF",
                color: BRAND_BLUE,
                border: "1px solid #ECECE6",
              }}
            >
              {tierLabel}
            </span>
          </div>

          <div className="flex items-baseline justify-between mb-3">
            <span
              className="text-3xl font-extrabold tracking-tight"
              style={{ color: BRAND_BLACK }}
            >
              {percent}%
            </span>
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: BRAND_BLUE }}
            >
              {doneCount}/{total} Completed
            </span>
          </div>

          <div className="mb-5">
            <StrengthBar percent={percent} />
          </div>

          <CheckList />

          {onImprove && percent < 100 && (
            <button
              type="button"
              onClick={onImprove}
              className="mt-5 w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90 flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: BRAND_BLACK,
                color: "#FFFFFF",
              }}
            >
              Improve Profile ›
            </button>
          )}
        </div>
      )}

      <div
        className="lg:hidden mx-3 sm:mx-6 mb-4 rounded-2xl overflow-hidden"
        style={{
          backgroundColor: BRAND_OFFWHITE,
          border: "1px solid #ECECE6",
          boxShadow: "0 2px 12px rgba(15,23,42,0.03)",
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none"
          onClick={() => setMobileOpen((v) => !v)}
        >
          <div className="shrink-0" style={{ width: 48 }}>
            <span
              className="text-sm font-extrabold"
              style={{ color: BRAND_BLACK }}
            >
              {percent}%
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: BRAND_BLACK }}>
              Profile Strength ·{" "}
              <span
                className="text-xs uppercase tracking-wider"
                style={{ color: BRAND_BLUE }}
              >
                {tierLabel}
              </span>
            </p>
            <div className="mt-1.5">
              <StrengthBar percent={percent} />
            </div>
          </div>

          <div
            className="shrink-0 w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: "#FFFFFF", border: "1px solid #ECECE6" }}
          >
            {mobileOpen ? (
              <IoChevronUpOutline size={16} color={BRAND_BLACK} />
            ) : (
              <IoChevronDownOutline size={16} color={BRAND_BLACK} />
            )}
          </div>
        </div>

        {mobileOpen && (
          <div
            className="px-4 pb-4 pt-3 flex flex-col gap-2"
            style={{ borderTop: "1px solid #ECECE6" }}
          >
            <CheckList small />
            {onImprove && percent < 100 && (
              <button
                type="button"
                onClick={onImprove}
                className="mt-2 w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90 flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: BRAND_BLACK,
                  color: "#FFFFFF",
                }}
              >
                Improve Profile ›
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}