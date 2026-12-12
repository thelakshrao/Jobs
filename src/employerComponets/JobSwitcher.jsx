"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { Briefcase, HardHat, ChevronDown, Search, Check } from "lucide-react";

const STATUS_DOT = {
    Open: "bg-emerald-500",
    Paused: "bg-amber-500",
    Closed: "bg-rose-500",
    Draft: "bg-neutral-400",
};

export default function JobSwitcher({ jobs = [], activeJobId, countsMap = {}, onSelect }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [highlightIdx, setHighlightIdx] = useState(0);
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    const activeJob = jobs.find((j) => j.id === activeJobId) || jobs[0] || null;
    const isActiveSkilled =
        activeJob?.hiringTrack === "skilled" || activeJob?.type === "project";

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (open) {
            setQuery("");
            setHighlightIdx(0);
            setTimeout(() => inputRef.current?.focus(), 10);
        }
    }, [open]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return jobs;
        return jobs.filter(
            (j) =>
                (j.title || "").toLowerCase().includes(q) ||
                (j.location || j.city || "").toLowerCase().includes(q),
        );
    }, [jobs, query]);

    const officeJobs = filtered.filter(
        (j) => j.hiringTrack !== "skilled" && j.type !== "project",
    );
    const skilledJobs = filtered.filter(
        (j) => j.hiringTrack === "skilled" || j.type === "project",
    );
    const orderedList = [...officeJobs, ...skilledJobs];

    const handleKeyDown = (e) => {
        if (!open) return;
        if (e.key === "Escape") {
            e.stopPropagation();
            setOpen(false);
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightIdx((prev) => Math.min(orderedList.length - 1, prev + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightIdx((prev) => Math.max(0, prev - 1));
        } else if (e.key === "Enter" && orderedList[highlightIdx]) {
            e.preventDefault();
            onSelect(orderedList[highlightIdx].id);
            setOpen(false);
        }
    };

    const renderGroup = (label, list, offset) => {
        if (list.length === 0) return null;
        return (
            <div className="py-1">
                <p className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400">
                    {label}
                </p>
                {list.map((job, idx) => {
                    const flatIdx = offset + idx;
                    const isSelected = job.id === activeJob?.id;
                    const isHighlighted = flatIdx === highlightIdx;
                    const count = countsMap[job.id] || 0;
                    const city = job.city || job.location || "";
                    const status = job.status || "Open";

                    return (
                        <button
                            key={job.id}
                            type="button"
                            onMouseEnter={() => setHighlightIdx(flatIdx)}
                            onClick={() => {
                                onSelect(job.id);
                                setOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${isHighlighted ? "bg-[#FCFCFA]" : "bg-white"
                                }`}
                        >
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <p className="text-xs font-black text-black truncate">
                                        {job.title || "Untitled Role"}
                                    </p>
                                    {job.type === "project" && (
                                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-600 border border-[#ECECE7] shrink-0">
                                            Legacy
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] font-medium text-neutral-500 truncate mt-0.5">
                                    {status} · {count} applicant{count !== 1 ? "s" : ""}
                                    {city ? ` · ${city}` : ""}
                                </p>
                            </div>
                            {isSelected && <Check size={14} className="text-[#3B82F6] shrink-0" />}
                        </button>
                    );
                })}
            </div>
        );
    };

    return (
        <div ref={containerRef} onKeyDown={handleKeyDown} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="inline-flex items-center gap-2.5 bg-white border border-[#ECECE7] hover:border-neutral-300 rounded-xl px-3.5 py-2 text-left shadow-2xs transition-colors"
            >
                <span className="w-6 h-6 rounded-lg bg-[#FCFCFA] border border-[#ECECE7] flex items-center justify-center text-black shrink-0">
                    {isActiveSkilled ? <HardHat size={13} /> : <Briefcase size={13} />}
                </span>
                <div className="min-w-0 max-w-[200px] sm:max-w-[260px]">
                    <div className="flex items-center gap-1.5">
                        <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[activeJob?.status || "Open"] || "bg-emerald-500"
                                }`}
                        />
                        <span className="text-xs font-black text-black truncate">
                            {activeJob?.title || "Select Role"}
                        </span>
                    </div>
                </div>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-[#FCFCFA] border border-[#ECECE7] text-neutral-600">
                    {countsMap[activeJob?.id] || 0}
                </span>
                <ChevronDown size={14} className="text-neutral-400 shrink-0" />
            </button>

            {open && (
                <div className="absolute left-0 mt-1.5 w-80 rounded-xl shadow-lg border border-[#ECECE7] bg-white z-40 overflow-hidden">
                    <div className="p-2 border-b border-[#ECECE7]">
                        <div className="relative">
                            <Search
                                size={13}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
                            />
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setHighlightIdx(0);
                                }}
                                placeholder="Filter roles by title or city..."
                                className="w-full pl-8 pr-2.5 py-1.5 text-xs font-medium bg-[#FCFCFA] border border-[#ECECE7] rounded-lg focus:outline-none focus:border-[#3B82F6]"
                            />
                        </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-[#ECECE7]">
                        {orderedList.length === 0 ? (
                            <p className="py-6 text-center text-xs font-medium text-neutral-400">
                                No matching roles
                            </p>
                        ) : (
                            <>
                                {renderGroup("Office & Professional", officeJobs, 0)}
                                {renderGroup("Skilled Workers", skilledJobs, officeJobs.length)}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}