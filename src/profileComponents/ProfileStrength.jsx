"use client";

import { useState } from "react";
import {
  IoCheckmarkCircle, IoEllipseOutline, IoChevronDownOutline, IoChevronUpOutline,
  IoPersonOutline, IoCameraOutline, IoDocumentTextOutline, IoBulbOutline,
  IoFolderOpenOutline, IoBriefcaseOutline, IoSchoolOutline, IoLinkOutline,
  IoCloudUploadOutline,
} from "react-icons/io5";

const BLUE = "#3B82F6";
const BLACK = "#141413";
const LINE = "#ECECE6";
const CARD = { background: "#FCFCFA", border: `1px solid ${LINE}`, boxShadow: "0 2px 14px rgba(15,23,42,0.03)" };
const IMPROVE_BTN = "w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#141413] hover:opacity-90 cursor-pointer";

// Keys must match what computeCompletedItems returns
export const STRENGTH_ITEMS = [
  { key: "basicInfo", label: "Basic info filled", Icon: IoPersonOutline },
  { key: "photo", label: "Profile photo added", Icon: IoCameraOutline },
  { key: "about", label: "Summary and job preferences", Icon: IoDocumentTextOutline },
  { key: "skills", label: "3+ skills added", Icon: IoBulbOutline },
  { key: "projects", label: "Project added", Icon: IoFolderOpenOutline },
  { key: "experience", label: "Work experience added", Icon: IoBriefcaseOutline },
  { key: "education", label: "Education added", Icon: IoSchoolOutline },
  { key: "links", label: "Social or portfolio link", Icon: IoLinkOutline },
  { key: "resume", label: "Resume uploaded", Icon: IoCloudUploadOutline },
  { key: "desiredRoles", label: "3+ desired roles", Icon: IoBriefcaseOutline },
];

// One place for the maths (dashboard and profile card both use it)
export const getStrength = (done = {}) =>
  Math.round((100 * STRENGTH_ITEMS.filter((i) => done[i.key]).length) / STRENGTH_ITEMS.length);

const tier = (p) =>
  p === 100 ? "COMPLETE" : p >= 75 ? "STRONG" : p >= 50 ? "GOOD" : p >= 25 ? "MEDIUM" : "GETTING STARTED";

function StrengthBar({ percent }) {
  const segs = ["LOW", "MEDIUM", "GOOD", "STRONG"];
  return (
    <div className="w-full" role="progressbar" aria-label="Profile strength" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className="flex gap-1 rounded-full overflow-hidden p-0.5 bg-white" style={{ border: `1px solid ${LINE}` }}>
        {segs.map((s, i) => (
          <div key={s} className="flex-1 h-2 rounded-full relative overflow-hidden" style={{ background: LINE }}>
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-all duration-700"
              style={{ width: `${Math.min(100, Math.max(0, ((percent - i * 25) / 25) * 100))}%`, background: BLUE }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-1.5 px-0.5">
        {segs.map((s, i) => {
          const on = percent >= (i + 1) * 25;
          return (
            <div key={s} className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: on ? BLUE : "#D4D4CE" }} />
              <span className="text-[9px] font-bold tracking-wider uppercase" style={{ color: on ? BLACK : "#8A8A84" }}>{s}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Unfinished rows are buttons: click one to jump to that section
function Checklist({ items, done, small, onGo }) {
  return (
    <ul className="w-full flex flex-col gap-0.5">
      {items.map(({ key, label, Icon }) => {
        const ok = !!done[key];
        return (
          <li key={key}>
            <button
              type="button" disabled={ok || !onGo} onClick={() => onGo(key)}
              className="w-full flex items-center justify-between gap-2 rounded-lg px-1 py-1.5 text-left enabled:hover:bg-white enabled:cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon size={small ? 13 : 15} color={ok ? BLUE : "#9A9A94"} className="shrink-0" />
                <span className={`${small ? "text-xs" : "text-[13px]"} font-medium truncate`} style={{ color: ok ? BLACK : "#6E6E6A" }}>{label}</span>
              </span>
              {ok ? <IoCheckmarkCircle size={small ? 16 : 19} color={BLUE} /> : <IoEllipseOutline size={small ? 16 : 19} color="#D4D4CE" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function ProfileStrength({ completedItems = {}, onImprove, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  const items = STRENGTH_ITEMS.map((i) =>
    i.key === "experience" && completedItems.fresher ? { ...i, label: "Fresher / student", Icon: IoPersonOutline } : i
  );
  const percent = getStrength(completedItems);
  const done = items.filter((i) => completedItems[i.key]).length;
  const hint =
    percent === 100 ? "Your profile is fully complete!"
      : onImprove ? "Tap an unfinished item to jump to it."
        : "Complete every item to boost your profile.";
  const improve = onImprove && percent < 100 && (
    <button type="button" onClick={() => onImprove()} className={IMPROVE_BTN}>Improve profile ›</button>
  );

  return (
    <>
      {/* Desktop card */}
      <div className="hidden lg:block rounded-[24px] p-6 w-full" style={CARD}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[15px] font-bold" style={{ color: BLACK }}>Profile strength</h3>
          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white" style={{ color: BLUE, border: `1px solid ${LINE}` }}>
            {tier(percent)}
          </span>
        </div>
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-3xl font-extrabold tracking-tight" style={{ color: BLACK }}>{percent}%</span>
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: BLUE }}>{done}/{items.length} completed</span>
        </div>
        <div className="mb-5"><StrengthBar percent={percent} /></div>
        <p className="text-xs font-medium text-[#7A7A75] mb-2">{hint}</p>
        <Checklist items={items} done={completedItems} onGo={onImprove} />
        {improve && <div className="mt-5">{improve}</div>}
      </div>

      {/* Mobile: collapsible bar */}
      <div className="lg:hidden w-full rounded-2xl overflow-hidden" style={CARD}>
        <div
          role="button" tabIndex={0} aria-expanded={open}
          onClick={() => setOpen(!open)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(!open))}
          className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none"
        >
          <span className="w-12 shrink-0 text-sm font-extrabold" style={{ color: BLACK }}>{percent}%</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: BLACK }}>
              Profile strength · <span className="text-xs uppercase tracking-wider" style={{ color: BLUE }}>{tier(percent)}</span>
            </p>
            <div className="mt-1.5"><StrengthBar percent={percent} /></div>
          </div>
          <span className="shrink-0 w-8 h-8 rounded-xl bg-white flex items-center justify-center" style={{ border: `1px solid ${LINE}` }}>
            {open ? <IoChevronUpOutline size={16} color={BLACK} /> : <IoChevronDownOutline size={16} color={BLACK} />}
          </span>
        </div>
        {open && (
          <div className="px-4 pb-4 pt-3 flex flex-col gap-2" style={{ borderTop: `1px solid ${LINE}` }}>
            <p className="text-[11px] font-medium text-[#7A7A75]">{hint}</p>
            <Checklist items={items} done={completedItems} small onGo={onImprove} />
            {improve && <div className="mt-2">{improve}</div>}
          </div>
        )}
      </div>
    </>
  );
}