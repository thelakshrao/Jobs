"use client";
import { useEffect, useMemo, useState } from "react";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { fetchOpenJobs } from "@/lib/jobData";
import { buildProfile, getRecommendedJobs } from "@/lib/jobRecommendations";

const RECOMMENDED_PATH = "/dashboard/jobs/recommended";
const seenKey = (uid) => `recommendedSeen:${uid}`;

function readSeen(uid) {
    try {
        return new Set(JSON.parse(localStorage.getItem(seenKey(uid)) || "[]"));
    } catch {
        return new Set();
    }
}

function writeSeen(uid, ids) {
    try {
        localStorage.setItem(seenKey(uid), JSON.stringify([...ids]));
    } catch { }
}

export default function useNewRecommendedJobs(pathname) {
    const [uid, setUid] = useState(null);
    const [userData, setUserData] = useState(null);
    const [jobs, setJobs] = useState(null);
    const [seen, setSeen] = useState(new Set());

    useEffect(() => {
        const unsub = auth.onAuthStateChanged((user) => {
            setUid(user ? user.uid : null);
            if (!user) {
                setUserData(null);
                setJobs(null);
                setSeen(new Set());
            } else {
                setSeen(readSeen(user.uid));
            }
        });
        return () => unsub();
    }, []);

    useEffect(() => {
        if (!uid) return;
        let active = true;

        Promise.all([api("/api/me"), fetchOpenJobs()])
            .then(([me, openJobs]) => {
                if (!active) return;
                const profile = me?.user || me?.profile || me;
                setUserData(profile || {});
                setJobs(openJobs);
            })
            .catch((err) => console.error(err));

        return () => {
            active = false;
        };
    }, [uid]);

    const recommendedIds = useMemo(() => {
        if (!userData || !jobs) return [];
        return getRecommendedJobs(jobs, buildProfile(userData)).map((r) => r.job.id);
    }, [userData, jobs]);

    const onRecommendedPage = pathname === RECOMMENDED_PATH;

    useEffect(() => {
        if (!uid || !onRecommendedPage || !userData || !jobs) return;
        const current = new Set(recommendedIds);
        const stillOpen = new Set(jobs.map((j) => j.id));
        const next = new Set(
            [...seen].filter((id) => stillOpen.has(id)).concat(recommendedIds)
        );
        const changed =
            next.size !== seen.size || [...current].some((id) => !seen.has(id));
        if (changed) {
            writeSeen(uid, next);
            setSeen(next);
        }
    }, [uid, onRecommendedPage, userData, jobs, recommendedIds, seen]);

    if (onRecommendedPage) return 0;
    return recommendedIds.filter((id) => !seen.has(id)).length;
}