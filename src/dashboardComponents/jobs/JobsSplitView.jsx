"use client";
import { useEffect, useRef, useState } from "react";
import JobCard from "@/dashboardComponents/jobs/JobCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";
import JobScoreCard, { JobsBlackHeaderBar, FloatingScoreWidget } from "@/dashboardComponents/jobs/JobScoreCard";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import { MobileDrawer } from "@/dashboardComponents/ui";

const MOBILE_LIMIT = 6;

export default function JobsSplitView({ tab, items, empty, selectedId, onSelect, saved, setSaved, userData, openId, resetKey }) {
    const [drawer, setDrawer] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const scoreRef = useRef(null);
    const selected = (items.find((i) => i.job.id === selectedId) || items[0])?.job;
    const canOpen = items.some((i) => i.job.id === openId);

    useEffect(() => setShowAll(false), [resetKey]);
    useEffect(() => {
        if (canOpen && window.innerWidth < 800) setDrawer(true);
    }, [openId, canOpen]);

    const saveToggle = (id) =>
        setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const cards = (list) =>
        list.map(({ job, reason }) => (
            <JobCard
                key={job.id}
                job={job}
                reason={reason}
                isSelected={selected?.id === job.id}
                isSaved={saved.includes(job.id)}
                onClick={() => {
                    onSelect(job.id);
                    if (window.innerWidth < 800) setDrawer(true);
                }}
                onSaveToggle={saveToggle}
            />
        ));

    const detail = (extra) =>
        selected && (
            <JobDetail
                key={selected.id}
                job={selected}
                isSaved={saved.includes(selected.id)}
                onSaveToggle={saveToggle}
                userData={userData}
                {...extra}
            />
        );

    return (
        <div
            className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-6 min-[800px]:pb-0 uppercase"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <style jsx global>{`
        .jobs-col-height { height: auto; }
        @media (min-width: 800px) { .jobs-col-height { height: calc(100vh - 72px); } }
        @media (min-width: 1024px) { .jobs-col-height { height: calc(100vh - 172px); } }
      `}</style>

            <div className="max-w-[1440px] mx-auto">
                {items.length === 0 ? (
                    <div className="max-w-xl mx-auto space-y-4">
                        <JobsBlackHeaderBar activeTab={tab} />
                        {empty}
                        <DashboardFooterLinks />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 min-[800px]:grid-cols-12 gap-5 items-start">
                        <div className="min-[800px]:col-span-5 min-[1024px]:col-span-4 min-[1189px]:col-span-3 flex flex-col gap-3 min-[800px]:sticky min-[800px]:top-[72px] min-[1024px]:top-36 min-[800px]:overflow-hidden jobs-col-height">
                            <div className="shrink-0">
                                <JobsBlackHeaderBar activeTab={tab} />
                            </div>
                            <div className="hidden min-[800px]:flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
                                {cards(items)}
                            </div>
                            <div className="flex min-[800px]:hidden flex-col gap-3">
                                {cards(showAll ? items : items.slice(0, MOBILE_LIMIT))}
                                {items.length > MOBILE_LIMIT && !showAll && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAll(true)}
                                        className="w-full py-2.5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold tracking-wider transition-colors cursor-pointer"
                                    >
                                        VIEW ALL JOBS ({items.length})
                                    </button>
                                )}
                                <div className="pt-2">
                                    <DashboardFooterLinks />
                                </div>
                            </div>
                        </div>

                        <div className="hidden min-[800px]:block min-[800px]:col-span-7 min-[1024px]:col-span-8 min-[1189px]:col-span-6 relative sticky top-[72px] min-[1024px]:top-36 overflow-hidden jobs-col-height">
                            <div className="h-full overflow-y-auto overscroll-contain pr-1 pb-24 min-[1189px]:pb-4">
                                {detail()}
                                <div className="min-[1189px]:hidden pb-4">
                                    <DashboardFooterLinks />
                                </div>
                            </div>
                            <div className="min-[1189px]:hidden absolute bottom-4 right-4 z-20">
                                <FloatingScoreWidget job={selected} userData={userData} />
                            </div>
                        </div>

                        <div className="hidden min-[1189px]:block min-[1189px]:col-span-3 space-y-4 sticky top-36 overflow-y-auto overscroll-contain pr-1 pb-4 jobs-col-height">
                            <JobScoreCard job={selected} userData={userData} />
                            <DashboardFooterLinks />
                        </div>
                    </div>
                )}
            </div>

            {drawer && selected && (
                <MobileDrawer onClose={() => setDrawer(false)} breakpoint={800} hideClass="min-[800px]:hidden" bodyClass="space-y-4">
                    {detail({ onMobileViewScore: () => scoreRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) })}
                    <div ref={scoreRef} className="px-4">
                        <JobScoreCard job={selected} userData={userData} />
                    </div>
                </MobileDrawer>
            )}
        </div>
    );
}

export function EmptyState({ icon: Icon, title, text, children }) {
    return (
        <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] flex flex-col items-center justify-center py-20 px-6 text-center uppercase">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-white border border-[#EFEFEA]">
                <Icon size={24} className="text-[#3B82F6]" />
            </div>
            <h2 className="text-lg font-bold text-black mb-1">{title}</h2>
            <p className="text-xs font-normal text-[#4A4A48] max-w-sm">{text}</p>
            {children}
        </div>
    );
}