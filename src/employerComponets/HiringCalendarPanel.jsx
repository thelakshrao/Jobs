"use client";
import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, BarChart3 } from "lucide-react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(val) {
    if (!val) return null;
    const d = val?.toDate ? val.toDate() : new Date(val);
    if (isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate(),
    ).padStart(2, "0")}`;
}

export default function HiringCalendarPanel({
    jobs = [],
    applications = [],
    activeJobId,
    activeJobStats,
    avgMatchScore,
    onSelectJob,
}) {
    const [cursor, setCursor] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [hoveredKey, setHoveredKey] = useState(null);

    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const monthLabel = cursor.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
    });

    // Aggregate events by YYYY-MM-DD
    const eventsByDate = useMemo(() => {
        const map = {};
        const addEvent = (key, event) => {
            if (!key) return;
            if (!map[key]) map[key] = [];
            map[key].push(event);
        };

        jobs.forEach((job) => {
            const postedKey = toDateKey(job.postedAt || job.createdAt);
            if (postedKey) {
                addEvent(postedKey, {
                    type: "posted",
                    label: `Posted: ${job.title || "Role"}`,
                    jobId: job.id,
                });
            }
            const deadlineKey = toDateKey(job.applicationDeadline);
            if (deadlineKey) {
                addEvent(deadlineKey, {
                    type: "deadline",
                    label: `Deadline: ${job.title || "Role"}`,
                    jobId: job.id,
                });
            }
            const startKey = toDateKey(job.jobStartDate);
            if (startKey) {
                addEvent(startKey, {
                    type: "start",
                    label: `Start date: ${job.title || "Role"}`,
                    jobId: job.id,
                });
            }
        });

        // Group applications per day
        const appCounts = {};
        applications.forEach((app) => {
            const k = toDateKey(app.appliedAt);
            if (!k) return;
            appCounts[k] = (appCounts[k] || 0) + 1;
        });
        Object.entries(appCounts).forEach(([k, count]) => {
            addEvent(k, {
                type: "applied",
                label: `${count} application${count !== 1 ? "s" : ""} received`,
            });
        });

        return map;
    }, [jobs, applications]);

    const firstDayOffset = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = toDateKey(new Date());

    const cells = [];
    for (let i = 0; i < firstDayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);

    // Funnel conversion metrics for active role
    const total = activeJobStats?.total || 0;
    const viewedCount = activeJobStats?.viewedCount || 0;
    const reviewRate = total > 0 ? Math.round((viewedCount / total) * 100) : 0;

    const funnelStages = [
        { label: "Shortlisted", count: activeJobStats?.shortlisted || 0, color: "#3B82F6" },
        { label: "Interview", count: activeJobStats?.interview || 0, color: "#000000" },
        { label: "Hired", count: activeJobStats?.hired || 0, color: "#059669" },
    ];

    return (
        <aside className="space-y-4 xl:sticky xl:top-16">
            <div className="bg-white rounded-2xl border border-[#ECECE7] p-4 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                        <CalendarIcon size={14} className="text-black" />
                        <h3 className="text-xs font-black text-black">Hiring Calendar</h3>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setCursor(new Date(year, month - 1, 1))}
                            className="p-1 rounded-lg border border-[#ECECE7] text-neutral-600 hover:bg-[#FCFCFA]"
                        >
                            <ChevronLeft size={13} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setCursor(new Date(year, month + 1, 1))}
                            className="p-1 rounded-lg border border-[#ECECE7] text-neutral-600 hover:bg-[#FCFCFA]"
                        >
                            <ChevronRight size={13} />
                        </button>
                    </div>
                </div>

                <p className="text-xs font-black text-black mb-2.5">{monthLabel}</p>
                <div className="grid grid-cols-7 text-center mb-1">
                    {DAYS.map((d) => (
                        <span key={d} className="text-[10px] font-bold text-neutral-400">
                            {d}
                        </span>
                    ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                    {cells.map((day, idx) => {
                        if (!day) return <div key={`empty-${idx}`} className="h-8" />;
                        const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(
                            day,
                        ).padStart(2, "0")}`;
                        const dayEvents = eventsByDate[key] || [];
                        const hasBlue = dayEvents.some(
                            (e) => e.type === "posted" || e.type === "applied",
                        );
                        const hasAmber = dayEvents.some(
                            (e) => e.type === "deadline" || e.type === "start",
                        );
                        const postedEvent = dayEvents.find((e) => e.jobId);
                        const isToday = key === todayKey;

                        return (
                            <div
                                key={key}
                                onMouseEnter={() => dayEvents.length > 0 && setHoveredKey(key)}
                                onMouseLeave={() => setHoveredKey(null)}
                                className="relative"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (postedEvent?.jobId && postedEvent.jobId !== activeJobId) {
                                            onSelectJob(postedEvent.jobId);
                                        }
                                    }}
                                    className={`w-full h-8 rounded-lg text-[11px] font-bold flex flex-col items-center justify-center transition-colors ${isToday
                                        ? "bg-black text-white"
                                        : hasBlue
                                            ? "bg-blue-50/80 text-black ring-1 ring-[#3B82F6]/40 hover:bg-blue-100/70"
                                            : hasAmber
                                                ? "bg-amber-50/80 text-black ring-1 ring-amber-300"
                                                : "text-neutral-700 hover:bg-[#FCFCFA]"
                                        } ${postedEvent ? "cursor-pointer" : "cursor-default"}`}
                                >
                                    <span>{day}</span>
                                    {(hasBlue || hasAmber) && (
                                        <span className="flex items-center gap-0.5 mt-0.5">
                                            {hasBlue && (
                                                <span className="w-1 h-1 rounded-full bg-[#3B82F6]" />
                                            )}
                                            {hasAmber && (
                                                <span className="w-1 h-1 rounded-full bg-amber-500" />
                                            )}
                                        </span>
                                    )}
                                </button>
                                {hoveredKey === key && dayEvents.length > 0 && (
                                    <div className="absolute bottom-full right-0 mb-1.5 w-52 p-2.5 rounded-xl bg-black text-white shadow-xl z-30 pointer-events-none">
                                        <p className="text-[10px] font-bold text-neutral-400 mb-1">
                                            {new Date(year, month, day).toLocaleDateString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                            })}
                                        </p>
                                        <ul className="space-y-1">
                                            {dayEvents.map((ev, i) => (
                                                <li key={i} className="text-[11px] font-semibold leading-snug">
                                                    • {ev.label}
                                                </li>
                                            ))}
                                        </ul>
                                        {postedEvent && (
                                            <p className="text-[9px] text-[#3B82F6] font-bold mt-1.5">
                                                Click to switch to this role
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#ECECE7] flex items-center justify-between text-[10px] font-semibold text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" /> Posted / Applied
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Deadline / Start
                    </span>
                </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#ECECE7] p-4 shadow-2xs space-y-3.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                        <BarChart3 size={14} className="text-black" />
                        <h3 className="text-xs font-black text-black">Pipeline Analytics</h3>
                    </div>
                    {avgMatchScore !== null && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-[#3B82F6] border border-blue-200">
                            Avg Match {avgMatchScore}%
                        </span>
                    )}
                </div>
                <div className="p-2.5 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] flex items-center justify-between">
                    <span className="text-[11px] font-bold text-neutral-600">
                        Profiles Reviewed
                    </span>
                    <span className="text-xs font-black text-black">
                        {viewedCount}/{total} ({reviewRate}%)
                    </span>
                </div>
                <div className="space-y-2.5">
                    {funnelStages.map((stage) => {
                        const pct = total > 0 ? Math.round((stage.count / total) * 100) : 0;
                        return (
                            <div key={stage.label}>
                                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                                    <span className="text-neutral-700">{stage.label}</span>
                                    <span className="text-black">
                                        {stage.count}{" "}
                                        <span className="text-neutral-400 font-medium">({pct}%)</span>
                                    </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-[#FCFCFA] border border-[#ECECE7] overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all duration-300"
                                        style={{ width: `${pct}%`, backgroundColor: stage.color }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </aside>
    );
}