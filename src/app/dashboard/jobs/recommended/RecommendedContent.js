"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { db, auth } from "@/lib/firebase";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import JobCard from "@/dashboardComponents/jobs/JobCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";
import JobScoreCard, {
  JobsBlackHeaderBar,
  FloatingScoreWidget,
} from "@/dashboardComponents/jobs/JobScoreCard";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import {
  buildProfile,
  getRecommendedJobs,
  profileHasSignal,
} from "@/lib/jobRecommendations";
import { Sparkles, UserCog, X } from "lucide-react";

function EmptyState({ icon: Icon, title, text, href, button }) {
  return (
    <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] flex flex-col items-center justify-center py-20 px-6 text-center uppercase">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-white border border-[#EFEFEA]">
        <Icon size={24} className="text-[#3B82F6]" />
      </div>
      <h2 className="text-lg font-bold text-black mb-1">{title}</h2>
      <p className="text-xs font-normal text-[#4A4A48] mb-5 max-w-sm">
        {text}
      </p>
      <Link
        href={href}
        className="px-6 py-2.5 rounded-full text-xs font-bold bg-black text-white border border-black hover:bg-white hover:text-black transition-colors"
      >
        {button}
      </Link>
    </div>
  );
}

export default function RecommendedContent() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("jobId");

  const [jobs, setJobs] = useState([]);
  const [userData, setUserData] = useState(null);
  const [selectedId, setSelectedId] = useState(preselectedId);
  const [loading, setLoading] = useState(true);
  const [savedJobs, setSavedJobs] = useState([]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showAllMobile, setShowAllMobile] = useState(false);
  const mobileScoreRef = useRef(null);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }
      try {
        const [userSnap, jobsSnap, savedSnap] = await Promise.all([
          getDoc(doc(db, "users", user.uid)),
          getDocs(query(collection(db, "jobs"), where("status", "==", "Open"))),
          getDocs(
            query(
              collection(db, "savedJobs"),
              where("applicantUid", "==", user.uid)
            )
          ),
        ]);
        const today = new Date().toISOString().split("T")[0];
        setUserData(userSnap.exists() ? userSnap.data() : {});
        setJobs(
          jobsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter(
              (j) => !j.applicationDeadline || j.applicationDeadline >= today
            )
        );
        setSavedJobs(savedSnap.docs.map((d) => d.data().jobId));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const profile = useMemo(
    () => (userData ? buildProfile(userData) : null),
    [userData]
  );
  const recommended = useMemo(
    () => (profile ? getRecommendedJobs(jobs, profile) : []),
    [jobs, profile]
  );

  const selected =
    recommended.find((r) => r.job.id === selectedId)?.job ||
    recommended[0]?.job ||
    null;

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 800) setMobileDrawerOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleCardClick = (job) => {
    setSelectedId(job.id);
    if (window.innerWidth < 800) setMobileDrawerOpen(true);
  };

  const saveToggle = (id) =>
    setSavedJobs((prev) =>
      prev.includes(id) ? prev.filter((j) => j !== id) : [...prev, id]
    );

  const scrollToMobileScore = () => {
    mobileScoreRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  if (loading)
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-white">
        <div className="w-7 h-7 border-[3px] border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
      </div>
    );

  const noSignal = !profile || !profileHasSignal(profile);
  const MOBILE_LIMIT = 6;
  const hasMoreMobile = recommended.length > MOBILE_LIMIT && !showAllMobile;

  return (
    <div
      className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-6 min-[800px]:pb-0 uppercase"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <style jsx global>{`
        .jobs-col-height {
          height: auto;
        }
        @media (min-width: 800px) {
          .jobs-col-height {
            height: calc(100vh - 72px);
          }
        }
        @media (min-width: 1024px) {
          .jobs-col-height {
            height: calc(100vh - 172px);
          }
        }
      `}</style>

      <div className="max-w-[1440px] mx-auto">
        {noSignal ? (
          <div className="max-w-xl mx-auto space-y-4">
            <JobsBlackHeaderBar activeTab="recommended" />
            <EmptyState
              icon={UserCog}
              title="ADD THE ROLES YOU'RE LOOKING FOR"
              text="COMPLETE YOUR PROFILE TO GET RECOMMENDATIONS. PICK THE ROLES YOU WANT AND ADD YOUR SKILLS."
              href="/dashboard/profile"
              button="COMPLETE YOUR PROFILE"
            />
            <DashboardFooterLinks />
          </div>
        ) : recommended.length === 0 ? (
          <div className="max-w-xl mx-auto space-y-4">
            <JobsBlackHeaderBar activeTab="recommended" />
            <EmptyState
              icon={Sparkles}
              title="NO MATCHES YET"
              text="NO OPEN JOB MATCHES YOUR PROFILE RIGHT NOW. CHECK ALL JOBS, OR ADD MORE ROLES AND SKILLS TO YOUR PROFILE."
              href="/dashboard/jobs"
              button="SEE ALL JOBS"
            />
            <DashboardFooterLinks />
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[800px]:grid-cols-12 gap-5 items-start">
            <div className="min-[800px]:col-span-5 min-[1024px]:col-span-4 min-[1189px]:col-span-3 flex flex-col gap-3 min-[800px]:sticky min-[800px]:top-[72px] min-[1024px]:top-36 min-[800px]:overflow-hidden jobs-col-height">
              <div className="shrink-0">
                <JobsBlackHeaderBar activeTab="recommended" />
              </div>

              <div className="hidden min-[800px]:flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
                {recommended.map(({ job, reason }) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    reason={reason}
                    isSelected={selected?.id === job.id}
                    isSaved={savedJobs.includes(job.id)}
                    onClick={() => handleCardClick(job)}
                    onSaveToggle={saveToggle}
                  />
                ))}
              </div>

              <div className="flex min-[800px]:hidden flex-col gap-3">
                {(showAllMobile
                  ? recommended
                  : recommended.slice(0, MOBILE_LIMIT)
                ).map(({ job, reason }) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    reason={reason}
                    isSelected={selected?.id === job.id}
                    isSaved={savedJobs.includes(job.id)}
                    onClick={() => handleCardClick(job)}
                    onSaveToggle={saveToggle}
                  />
                ))}

                {hasMoreMobile && (
                  <button
                    type="button"
                    onClick={() => setShowAllMobile(true)}
                    className="w-full py-2.5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold tracking-wider transition-colors cursor-pointer"
                  >
                    VIEW ALL JOBS ({recommended.length})
                  </button>
                )}

                <div className="pt-2">
                  <DashboardFooterLinks />
                </div>
              </div>
            </div>

            <div className="hidden min-[800px]:block min-[800px]:col-span-7 min-[1024px]:col-span-8 min-[1189px]:col-span-6 relative sticky top-[72px] min-[1024px]:top-36 overflow-hidden jobs-col-height">
              <div className="h-full overflow-y-auto overscroll-contain pr-1 pb-24 min-[1189px]:pb-4">
                {selected && (
                  <>
                    <JobDetail
                      key={selected.id}
                      job={selected}
                      isSaved={savedJobs.includes(selected.id)}
                      onSaveToggle={saveToggle}
                      userData={userData}
                    />
                    <div className="min-[1189px]:hidden pb-4">
                      <DashboardFooterLinks />
                    </div>
                  </>
                )}
              </div>

              {selected && (
                <div className="min-[1189px]:hidden absolute bottom-4 right-4 z-20">
                  <FloatingScoreWidget job={selected} userData={userData} />
                </div>
              )}
            </div>

            <div className="hidden min-[1189px]:block min-[1189px]:col-span-3 space-y-4 sticky top-36 overflow-y-auto overscroll-contain pr-1 pb-4 jobs-col-height">
              {selected && (
                <JobScoreCard job={selected} userData={userData} />
              )}
              <DashboardFooterLinks />
            </div>
          </div>
        )}
      </div>

      {mobileDrawerOpen && selected && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 min-[800px]:hidden"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className="fixed inset-x-0 bottom-0 z-50 min-[800px]:hidden flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA]"
            style={{
              maxHeight: "92vh",
              boxShadow: "0 -8px 40px rgba(0,0,0,0.18)",
            }}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0 bg-[#FCFCFA]">
              <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto" />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#EFEFEA]"
              >
                <X size={16} className="text-black" />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain flex-1 space-y-4 pb-6">
              <JobDetail
                key={selected.id}
                job={selected}
                isSaved={savedJobs.includes(selected.id)}
                onSaveToggle={saveToggle}
                userData={userData}
                onMobileViewScore={scrollToMobileScore}
              />
              <div ref={mobileScoreRef} className="px-4">
                <JobScoreCard job={selected} userData={userData} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}