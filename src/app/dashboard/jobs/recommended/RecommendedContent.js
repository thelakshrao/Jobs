"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { Sparkles, UserCog } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { fetchOpenJobs, fetchSavedJobIds } from "@/lib/jobData";
import { buildProfile, getRecommendedJobs, profileHasSignal } from "@/lib/jobRecommendations";
import JobsSplitView, { EmptyState } from "@/dashboardComponents/jobs/JobsSplitView";
import { Spinner } from "@/dashboardComponents/ui";

export default function RecommendedContent() {
  const [selectedId, setSelectedId] = useState(useSearchParams().get("jobId"));
  const [jobs, setJobs] = useState([]);
  const [userData, setUserData] = useState(null);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      auth.onAuthStateChanged(async (user) => {
        try {
          if (!user) return;
          const [snap, openJobs, ids] = await Promise.all([
            getDoc(doc(db, "users", user.uid)),
            fetchOpenJobs(),
            fetchSavedJobIds(user.uid),
          ]);
          setUserData(snap.exists() ? snap.data() : {});
          setJobs(openJobs);
          setSaved(ids);
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      }),
    []
  );

  const profile = useMemo(() => userData && buildProfile(userData), [userData]);
  const recommended = useMemo(() => (profile ? getRecommendedJobs(jobs, profile) : []), [jobs, profile]);

  if (loading) return <Spinner />;

  const noSignal = !profile || !profileHasSignal(profile);
  const [icon, title, text, href, button] = noSignal
    ? [UserCog, "ADD THE ROLES YOU'RE LOOKING FOR", "COMPLETE YOUR PROFILE TO GET RECOMMENDATIONS. PICK THE ROLES YOU WANT AND ADD YOUR SKILLS.", "/dashboard/profile", "COMPLETE YOUR PROFILE"]
    : [Sparkles, "NO MATCHES YET", "NO OPEN JOB MATCHES YOUR PROFILE RIGHT NOW. CHECK ALL JOBS, OR ADD MORE ROLES AND SKILLS TO YOUR PROFILE.", "/dashboard/jobs", "SEE ALL JOBS"];

  return (
    <JobsSplitView
      tab="recommended"
      items={noSignal ? [] : recommended}
      empty={
        <EmptyState icon={icon} title={title} text={text}>
          <Link href={href} className="mt-5 px-6 py-2.5 rounded-full text-xs font-bold bg-black text-white border border-black hover:bg-white hover:text-black transition-colors">
            {button}
          </Link>
        </EmptyState>
      }
      selectedId={selectedId}
      onSelect={setSelectedId}
      saved={saved}
      setSaved={setSaved}
      userData={userData}
    />
  );
}