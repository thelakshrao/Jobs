"use client";
import { useState, useEffect, useRef } from "react";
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
import { Briefcase, X } from "lucide-react";

export default function JobsContent() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("jobId");
  const urlKeyword = searchParams.get("q") || searchParams.get("search") || "";
  const urlLocation = searchParams.get("location") || "";
  const urlJobType = searchParams.get("jobType") || "";
  const urlWorkType = searchParams.get("workType") || "";
  const urlDepartment = searchParams.get("department") || "";

  const [jobs, setJobs] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedJobs, setSavedJobs] = useState([]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showAllMobile, setShowAllMobile] = useState(false);
  const mobileScoreRef = useRef(null);

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "jobs"), where("status", "==", "Open"))
        );
        const today = new Date().toISOString().split("T")[0];
        const loaded = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(
            (job) =>
              !job.applicationDeadline || job.applicationDeadline >= today
          );
        setJobs(loaded);
        setFiltered(loaded);
        if (preselectedId) {
          const match = loaded.find((j) => j.id === preselectedId);
          setSelectedJob(match || loaded[0] || null);
          if (match && window.innerWidth < 800) setMobileDrawerOpen(true);
        } else {
          setSelectedJob(loaded[0] || null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchJobs();
  }, [preselectedId]);

  useEffect(() => {
    if (!jobs.length) return;
    if (
      !urlKeyword &&
      !urlLocation &&
      !urlJobType &&
      !urlWorkType &&
      !urlDepartment
    )
      return;

    const keyword = urlKeyword.toLowerCase();
    const loc = urlLocation.toLowerCase();

    const result = jobs.filter((job) => {
      const matchKeyword =
        !keyword ||
        job.title?.toLowerCase().includes(keyword) ||
        job.companyName?.toLowerCase().includes(keyword);
      const matchLocation =
        !loc ||
        job.location?.toLowerCase().includes(loc) ||
        job.targetCountry?.toLowerCase().includes(loc);
      const jobTypeValue = job.jobType || job.type;
      const matchJobType = !urlJobType || jobTypeValue === urlJobType;
      const matchWorkType = !urlWorkType || job.workType === urlWorkType;
      const matchDepartment =
        !urlDepartment || job.department === urlDepartment;
      return (
        matchKeyword &&
        matchLocation &&
        matchJobType &&
        matchWorkType &&
        matchDepartment
      );
    });

    setFiltered(result);
    setShowAllMobile(false);

    if (preselectedId) {
      const stillPresent = result.find((j) => j.id === preselectedId);
      if (stillPresent) {
        setSelectedJob(stillPresent);
        return;
      }
    }
    setSelectedJob(result[0] || null);
  }, [
    jobs,
    urlKeyword,
    urlLocation,
    urlJobType,
    urlWorkType,
    urlDepartment,
    preselectedId,
  ]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) return;
      try {
        const [savedSnap, userSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, "savedJobs"),
              where("applicantUid", "==", user.uid)
            )
          ),
          getDoc(doc(db, "users", user.uid)),
        ]);
        setSavedJobs(savedSnap.docs.map((d) => d.data().jobId));
        if (userSnap.exists()) {
          setUserData(userSnap.data());
        }
      } catch (err) {
        console.error(err);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const handler = (e) => {
      const { title = "", location = "" } = e.detail || {};
      const result = jobs.filter((job) => {
        const matchTitle =
          !title ||
          job.title?.toLowerCase().includes(title.toLowerCase()) ||
          job.companyName?.toLowerCase().includes(title.toLowerCase());
        const matchLocation =
          !location ||
          job.location?.toLowerCase().includes(location.toLowerCase()) ||
          job.targetCountry?.toLowerCase().includes(location.toLowerCase());
        return matchTitle && matchLocation;
      });
      setFiltered(result);
      setShowAllMobile(false);
      setSelectedJob(result.length > 0 ? result[0] : null);
    };
    window.addEventListener("jobSearch", handler);
    return () => window.removeEventListener("jobSearch", handler);
  }, [jobs]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 800) setMobileDrawerOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleCardClick = (job) => {
    setSelectedJob(job);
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

  const MOBILE_LIMIT = 6;
  const hasMoreMobile = filtered.length > MOBILE_LIMIT && !showAllMobile;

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
        {filtered.length === 0 ? (
          <div className="max-w-xl mx-auto space-y-4">
            <JobsBlackHeaderBar activeTab="all" />
            <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] flex flex-col items-center justify-center py-20 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-white border border-[#EFEFEA]">
                <Briefcase size={24} className="text-[#3B82F6]" />
              </div>
              <h2 className="text-lg font-bold text-black mb-1">
                NO JOBS FOUND
              </h2>
              <p className="text-xs font-normal text-[#4A4A48]">
                TRY DIFFERENT KEYWORDS OR LOCATION
              </p>
            </div>
            <DashboardFooterLinks />
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[800px]:grid-cols-12 gap-5 items-start">
            <div className="min-[800px]:col-span-5 min-[1024px]:col-span-4 min-[1189px]:col-span-3 flex flex-col gap-3 min-[800px]:sticky min-[800px]:top-[72px] min-[1024px]:top-36 min-[800px]:overflow-hidden jobs-col-height">
              <div className="shrink-0">
                <JobsBlackHeaderBar activeTab="all" />
              </div>

              <div className="hidden min-[800px]:flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
                {filtered.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    isSelected={selectedJob?.id === job.id}
                    isSaved={savedJobs.includes(job.id)}
                    onClick={() => handleCardClick(job)}
                    onSaveToggle={saveToggle}
                  />
                ))}
              </div>

              <div className="flex min-[800px]:hidden flex-col gap-3">
                {(showAllMobile
                  ? filtered
                  : filtered.slice(0, MOBILE_LIMIT)
                ).map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    isSelected={selectedJob?.id === job.id}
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
                    VIEW ALL JOBS ({filtered.length})
                  </button>
                )}

                <div className="pt-2">
                  <DashboardFooterLinks />
                </div>
              </div>
            </div>

            <div className="hidden min-[800px]:block min-[800px]:col-span-7 min-[1024px]:col-span-8 min-[1189px]:col-span-6 relative sticky top-[72px] min-[1024px]:top-36 overflow-hidden jobs-col-height">
              <div className="h-full overflow-y-auto overscroll-contain pr-1 pb-24 min-[1189px]:pb-4">
                {selectedJob && (
                  <>
                    <JobDetail
                      key={selectedJob.id}
                      job={selectedJob}
                      isSaved={savedJobs.includes(selectedJob.id)}
                      onSaveToggle={saveToggle}
                      userData={userData}
                    />
                    <div className="min-[1189px]:hidden pb-4">
                      <DashboardFooterLinks />
                    </div>
                  </>
                )}
              </div>

              {selectedJob && (
                <div className="min-[1189px]:hidden absolute bottom-4 right-4 z-20">
                  <FloatingScoreWidget
                    job={selectedJob}
                    userData={userData}
                  />
                </div>
              )}
            </div>

            <div className="hidden min-[1189px]:block min-[1189px]:col-span-3 space-y-4 sticky top-36 overflow-y-auto overscroll-contain pr-1 pb-4 jobs-col-height">
              {selectedJob && (
                <JobScoreCard job={selectedJob} userData={userData} />
              )}
              <DashboardFooterLinks />
            </div>
          </div>
        )}
      </div>

      {mobileDrawerOpen && selectedJob && (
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
                key={selectedJob.id}
                job={selectedJob}
                isSaved={savedJobs.includes(selectedJob.id)}
                onSaveToggle={saveToggle}
                userData={userData}
                onMobileViewScore={scrollToMobileScore}
              />
              <div ref={mobileScoreRef} className="px-4">
                <JobScoreCard job={selectedJob} userData={userData} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}