"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
    buildProfile,
    getRecommendedJobs,
    profileHasSignal,
} from "@/lib/jobRecommendations";
import JobCard from "@/dashboardComponents/jobs/JobCard";

export default function RecommendedJobsWidget({ profile, about }) {
    const router = useRouter();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        const loadOpenJobs = async () => {
            try {
                const snap = await getDocs(
                    query(collection(db, "jobs"), where("status", "==", "Open"))
                );
                const today = new Date().toISOString().split("T")[0];
                const validJobs = snap.docs
                    .map((d) => ({ id: d.id, ...d.data() }))
                    .filter(
                        (j) => !j.applicationDeadline || j.applicationDeadline >= today
                    );

                if (active) {
                    setJobs(validJobs);
                    setLoading(false);
                }
            } catch (err) {
                console.error("Failed to fetch recommended jobs:", err);
                if (active) setLoading(false);
            }
        };

        loadOpenJobs();
        return () => {
            active = false;
        };
    }, []);

    const recProfile = useMemo(
        () => buildProfile({ ...(profile || {}), about: about || {} }),
        [profile, about]
    );

    const recommended = useMemo(() => {
        if (!profileHasSignal(recProfile)) return [];
        return getRecommendedJobs(jobs, recProfile).slice(0, 3);
    }, [jobs, recProfile]);

    return (
        <div
            className="w-full uppercase"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <div className="flex items-center justify-between px-1 mb-2.5">
                <h3 className="text-[11.5px] font-extrabold tracking-wider text-[#141413]">
                    RECOMMENDED FOR YOU
                </h3>
                <Link
                    href="/dashboard/jobs/recommended"
                    className="text-[11px] font-extrabold tracking-wider text-[#3B82F6] hover:underline"
                >
                    SEE ALL
                </Link>
            </div>

            {loading ? (
                <div className="h-44 rounded-[24px] bg-[#FCFCFA] border border-[#EFEFEA] animate-pulse" />
            ) : recommended.length === 0 ? (
                <div
                    className="rounded-[24px] bg-[#FCFCFA] p-5 text-center"
                    style={{
                        border: "1px solid #EFEFEA",
                        boxShadow: "0 2px 14px rgba(15,23,42,0.03)",
                    }}
                >
                    <p className="text-[11px] font-medium text-[#7A7A75]">
                        NO MATCHING OPEN JOBS RIGHT NOW.
                    </p>
                </div>
            ) : (
                <div className="flex flex-col gap-3">
                    {recommended.map(({ job, reason }) => (
                        <JobCard
                            key={job.id}
                            job={job}
                            reason={reason}
                            isSelected={false}
                            isSaved={false}
                            onClick={() =>
                                router.push(`/dashboard/jobs/recommended?jobId=${job.id}`)
                            }
                            onSaveToggle={() =>
                                router.push(`/dashboard/jobs/recommended?jobId=${job.id}`)
                            }
                        />
                    ))}
                </div>
            )}
        </div>
    );
}