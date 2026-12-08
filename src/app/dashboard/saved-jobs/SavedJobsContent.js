"use client";
import { useEffect, useState, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  Bookmark,
  Briefcase,
  MapPin,
  Search,
  HardHat,
  Lock,
  X,
} from "lucide-react";
import JobCard, { getCompanyMonogram } from "@/dashboardComponents/jobs/JobCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";
import JobScoreCard, {
  JobsBlackHeaderBar,
} from "@/dashboardComponents/jobs/JobScoreCard";
import AppliedJobDetailCard from "@/dashboardComponents/jobs/AppliedJobDetailCard";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import {
  buildProfile,
  getRecommendedJobs,
} from "@/lib/jobRecommendations";

function timeAgo(dateVal) {
  if (!dateVal) return null;
  const date = dateVal?.toDate
    ? dateVal.toDate()
    : typeof dateVal?.seconds === "number"
      ? new Date(dateVal.seconds * 1000)
      : new Date(dateVal);
  if (isNaN(date.getTime())) return null;
  const diff = new Date() - date;
  const mins = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "1d ago";
  if (days < 14) return `${days}d ago`;
  if (weeks === 1) return "1w ago";
  if (weeks < 4) return `${weeks}w ago`;
  if (months === 1) return "1mo ago";
  return `${months}mo ago`;
}

export default function MyJobsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    tabParam === "Applied" ? "Applied" : "Saved"
  );

  const [savedJobs, setSavedJobs] = useState([]);
  const [savedProjects, setSavedProjects] = useState([]);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [jobsById, setJobsById] = useState({});
  const [allOpenJobs, setAllOpenJobs] = useState([]);
  const [userData, setUserData] = useState(null);
  const [savedJobIds, setSavedJobIds] = useState([]);

  const [selectedSavedItem, setSelectedSavedItem] = useState(null);
  const [selectedAppliedApp, setSelectedAppliedApp] = useState(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tabParam === "Applied" || tabParam === "Saved") {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      try {
        const [userSnap, savedSnap, savedProjSnap, appliedSnap, openJobsSnap] =
          await Promise.all([
            getDoc(doc(db, "users", user.uid)),
            getDocs(
              query(
                collection(db, "savedJobs"),
                where("applicantUid", "==", user.uid)
              )
            ),
            getDocs(
              query(
                collection(db, "savedProjects"),
                where("applicantUid", "==", user.uid)
              )
            ),
            getDocs(
              query(
                collection(db, "applications"),
                where("applicantUid", "==", user.uid)
              )
            ),
            getDocs(query(collection(db, "jobs"), where("status", "==", "Open"))),
          ]);

        const today = new Date().toISOString().split("T")[0];

        if (userSnap.exists()) {
          setUserData(userSnap.data());
        }

        const openLoaded = openJobsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(
            (job) =>
              !job.applicationDeadline || job.applicationDeadline >= today
          );
        setAllOpenJobs(openLoaded);

        const jobMap = {};
        openLoaded.forEach((j) => {
          jobMap[j.id] = j;
        });

        const sJobIds = savedSnap.docs.map((d) => d.data().jobId);
        setSavedJobIds(sJobIds);
        const savedJobDetails = await Promise.all(
          sJobIds.map(async (jobId) => {
            if (jobMap[jobId]) return jobMap[jobId];
            const jobDoc = await getDoc(doc(db, "jobs", jobId));
            if (!jobDoc.exists()) return null;
            const jData = { id: jobDoc.id, ...jobDoc.data() };
            jobMap[jobId] = jData;
            return jData;
          })
        );
        const formattedSavedJobs = savedJobDetails
          .filter(Boolean)
          .map((job) => ({
            ...job,
            _itemType: "job",
            isClosed:
              job.status === "closed" ||
              job.status === "draft" ||
              (job.applicationDeadline && job.applicationDeadline < today),
          }));
        setSavedJobs(formattedSavedJobs);

        const sProjIds = savedProjSnap.docs.map((d) => d.data().projectId);
        const savedProjDetails = await Promise.all(
          sProjIds.map(async (projId) => {
            const projDoc = await getDoc(doc(db, "projects", projId));
            if (!projDoc.exists()) return null;
            return { id: projDoc.id, ...projDoc.data() };
          })
        );
        const formattedSavedProjects = savedProjDetails
          .filter(Boolean)
          .map((proj) => ({
            ...proj,
            _itemType: "project",
            isClosed: proj.deadline && proj.deadline < today,
          }));
        setSavedProjects(formattedSavedProjects);

        const apps = appliedSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const dateA = a.appliedAt?.toDate
              ? a.appliedAt.toDate()
              : new Date(a.appliedAt || 0);
            const dateB = b.appliedAt?.toDate
              ? b.appliedAt.toDate()
              : new Date(b.appliedAt || 0);
            return dateB - dateA;
          });

        await Promise.all(
          apps.map(async (app) => {
            if (!app.jobId || jobMap[app.jobId]) return;
            const jSnap = await getDoc(doc(db, "jobs", app.jobId));
            if (jSnap.exists()) {
              jobMap[app.jobId] = { id: jSnap.id, ...jSnap.data() };
            }
          })
        );

        setJobsById(jobMap);
        setAppliedJobs(apps);

        const combinedSaved = [
          ...formattedSavedJobs,
          ...formattedSavedProjects,
        ];
        setSelectedSavedItem(combinedSaved[0] || null);
        setSelectedAppliedApp(apps[0] || null);
      } catch (err) {
        console.error("My jobs fetch error:", err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [router]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileDrawerOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const combinedSavedList = useMemo(
    () => [...savedJobs, ...savedProjects],
    [savedJobs, savedProjects]
  );

  const recommendedList = useMemo(() => {
    if (!userData || allOpenJobs.length === 0) return [];
    const profile = buildProfile(userData);
    return getRecommendedJobs(allOpenJobs, profile).slice(0, 4);
  }, [userData, allOpenJobs]);

  const activeRightJob = useMemo(() => {
    if (activeTab === "Saved") {
      return selectedSavedItem?._itemType === "job" ? selectedSavedItem : null;
    }
    if (selectedAppliedApp) {
      return (
        jobsById[selectedAppliedApp.jobId] || {
          id: selectedAppliedApp.jobId,
          title: selectedAppliedApp.jobTitle,
          companyName: selectedAppliedApp.companyName,
          location: selectedAppliedApp.applicantLocation,
        }
      );
    }
    return null;
  }, [activeTab, selectedSavedItem, selectedAppliedApp, jobsById]);

  const saveToggle = (id) => {
    setSavedJobIds((prev) =>
      prev.includes(id) ? prev.filter((j) => j !== id) : [...prev, id]
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-white">
        <div className="w-7 h-7 border-[3px] border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const currentCount =
    activeTab === "Saved" ? combinedSavedList.length : appliedJobs.length;

  const COLUMN_HEIGHT = "calc(100vh - 172px)";

  return (
    <div
      className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-0 uppercase"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <div className="max-w-[1440px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div
            className="lg:col-span-3 flex flex-col gap-3 lg:sticky lg:top-36 overflow-hidden"
            style={{ height: COLUMN_HEIGHT }}
          >
            <div className="shrink-0">
              <JobsBlackHeaderBar
                activeTab={activeTab === "Saved" ? "saved" : "applied"}
                count={currentCount}
              />
            </div>

            {activeTab === "Saved" ? (
              combinedSavedList.length === 0 ? (
                <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#EFEFEA] flex items-center justify-center mx-auto mb-3">
                    <Bookmark size={20} className="text-[#3B82F6]" />
                  </div>
                  <p className="text-sm font-bold text-black">
                    NO SAVED JOBS YET
                  </p>
                  <p className="text-xs font-normal text-[#4A4A48] mt-1 mb-4">
                    SAVE JOBS YOU ARE INTERESTED IN TO VIEW THEM HERE.
                  </p>
                  <Link
                    href="/dashboard/jobs"
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold transition-colors"
                  >
                    <Search size={13} />
                    BROWSE JOBS
                  </Link>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
                  {combinedSavedList.map((item) => {
                    const isSelected = selectedSavedItem?.id === item.id;
                    if (item._itemType === "job") {
                      return (
                        <JobCard
                          key={item.id}
                          job={item}
                          isSelected={isSelected}
                          isSaved={savedJobIds.includes(item.id)}
                          onClick={() => {
                            setSelectedSavedItem(item);
                            if (window.innerWidth < 1024)
                              setMobileDrawerOpen(true);
                          }}
                          onSaveToggle={saveToggle}
                        />
                      );
                    }
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedSavedItem(item);
                          if (window.innerWidth < 1024)
                            setMobileDrawerOpen(true);
                        }}
                        className={`rounded-2xl border p-4 cursor-pointer transition-all bg-[#FCFCFA] shrink-0 ${isSelected
                          ? "border-black"
                          : "border-[#EFEFEA] hover:border-black/50"
                          }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                            {item.isClosed ? (
                              <Lock size={16} />
                            ) : (
                              <HardHat size={16} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-[#4A4A48] truncate">
                              {item.company || "PROJECT"}
                            </p>
                            <h3 className="text-sm font-bold text-black truncate mt-0.5">
                              {item.title}
                            </h3>
                            {(item.location || item.state) && (
                              <p className="text-[11px] font-normal text-[#4A4A48] truncate mt-0.5">
                                {[item.location, item.state]
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : appliedJobs.length === 0 ? (
              <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#EFEFEA] flex items-center justify-center mx-auto mb-3">
                  <Briefcase size={20} className="text-[#3B82F6]" />
                </div>
                <p className="text-sm font-bold text-black">
                  NO APPLICATIONS YET
                </p>
                <p className="text-xs font-normal text-[#4A4A48] mt-1 mb-4">
                  JOBS YOU APPLY TO WILL APPEAR HERE WITH LIVE STATUS.
                </p>
                <Link
                  href="/dashboard/jobs"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold transition-colors"
                >
                  <Search size={13} />
                  BROWSE JOBS
                </Link>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
                {appliedJobs.map((app) => {
                  const isSelected = selectedAppliedApp?.id === app.id;
                  const jobDoc = jobsById[app.jobId];
                  const title =
                    jobDoc?.title || app.jobTitle || app.projectTitle || "ROLE";
                  const company =
                    jobDoc?.companyName || app.companyName || "COMPANY";
                  const logoUrl =
                    jobDoc?.companyLogo ||
                    jobDoc?.logoURL ||
                    app.companyLogo ||
                    "";
                  const monogram = getCompanyMonogram(company);
                  const when = timeAgo(app.appliedAt);
                  const statusText = (app.status || "Applied").toUpperCase();

                  return (
                    <div
                      key={app.id}
                      onClick={() => {
                        setSelectedAppliedApp(app);
                        if (window.innerWidth < 1024)
                          setMobileDrawerOpen(true);
                      }}
                      className={`rounded-2xl border p-4 cursor-pointer transition-all bg-[#FCFCFA] shrink-0 ${isSelected
                        ? "border-black"
                        : "border-[#EFEFEA] hover:border-black/50"
                        }`}
                    >
                      <div className="flex items-start gap-3">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={company}
                            className="w-11 h-11 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-[#3B82F6] text-white flex items-center justify-center text-sm font-bold shrink-0">
                            {monogram}
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold text-[#4A4A48] truncate">
                            {company}
                          </p>
                          <h3 className="text-[14.5px] font-bold text-black leading-snug truncate mt-0.5">
                            {title}
                          </h3>
                          {app.applicantLocation && (
                            <p className="text-[11px] font-normal text-[#4A4A48] truncate mt-0.5 flex items-center gap-1">
                              <MapPin size={10} />
                              {app.applicantLocation}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#EFEFEA]">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${statusText === "REJECTED"
                            ? "bg-red-50 text-red-600 border-red-200"
                            : statusText === "HIRED" ||
                              statusText === "SHORTLISTED"
                              ? "bg-green-50 text-green-700 border-green-200"
                              : "bg-white text-black border-[#EFEFEA]"
                            }`}
                        >
                          {statusText}
                        </span>
                        {when && (
                          <span className="text-[10.5px] font-normal text-[#4A4A48]">
                            APPLIED {when}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="hidden lg:block lg:col-span-6 sticky top-36 overflow-y-auto overscroll-contain pr-1 pb-4"
            style={{ height: COLUMN_HEIGHT }}
          >
            {activeTab === "Saved" ? (
              selectedSavedItem ? (
                selectedSavedItem._itemType === "job" ? (
                  <JobDetail
                    key={selectedSavedItem.id}
                    job={selectedSavedItem}
                    isSaved={savedJobIds.includes(selectedSavedItem.id)}
                    onSaveToggle={saveToggle}
                  />
                ) : (
                  <div className="bg-[#FCFCFA] rounded-2xl border border-[#EFEFEA] p-6">
                    <p className="text-xs font-bold text-[#4A4A48]">
                      {selectedSavedItem.company || "SAVED PROJECT"}
                    </p>
                    <h2 className="text-xl font-bold text-black mt-1">
                      {selectedSavedItem.title}
                    </h2>
                    <p className="text-xs font-normal text-[#4A4A48] mt-3 normal-case leading-relaxed">
                      {selectedSavedItem.description ||
                        "Click below to view full project details."}
                    </p>
                    <Link
                      href={`/dashboard/projects?projectId=${selectedSavedItem.id}`}
                      className="inline-block mt-5 px-6 py-2.5 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold transition-colors"
                    >
                      OPEN PROJECT
                    </Link>
                  </div>
                )
              ) : (
                <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-12 text-center">
                  <p className="text-sm font-bold text-[#4A4A48]">
                    SELECT A SAVED JOB TO VIEW DETAILS
                  </p>
                </div>
              )
            ) : selectedAppliedApp ? (
              <AppliedJobDetailCard
                key={selectedAppliedApp.id}
                app={selectedAppliedApp}
                job={jobsById[selectedAppliedApp.jobId]}
                userData={userData}
                isSaved={savedJobIds.includes(selectedAppliedApp.jobId)}
                onSaveToggle={saveToggle}
              />
            ) : (
              <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-12 text-center">
                <p className="text-sm font-bold text-[#4A4A48]">
                  SELECT AN APPLICATION TO VIEW STATUS
                </p>
              </div>
            )}
          </div>

          <div
            className="lg:col-span-3 space-y-5 lg:sticky lg:top-36 overflow-y-auto overscroll-contain pr-1 pb-4"
            style={{ height: COLUMN_HEIGHT }}
          >
            {activeRightJob && (
              <JobScoreCard
                job={activeRightJob}
                userData={userData}
                compact={true}
              />
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold tracking-wider text-black">
                  RECOMMENDED FOR YOU
                </h2>
                <Link
                  href="/dashboard/jobs/recommended"
                  className="text-[10.5px] font-bold text-[#3B82F6] hover:underline"
                >
                  SEE ALL
                </Link>
              </div>

              {recommendedList.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {recommendedList.map(({ job, reason }) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      reason={reason}
                      isSelected={false}
                      isSaved={savedJobIds.includes(job.id)}
                      onClick={() =>
                        router.push(`/dashboard/jobs?jobId=${job.id}`)
                      }
                      onSaveToggle={saveToggle}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-5 text-center">
                  <p className="text-xs font-bold text-black">
                    NO RECOMMENDATIONS YET
                  </p>
                  <p className="text-[11px] font-normal text-[#4A4A48] mt-1 mb-3">
                    UPDATE YOUR SKILLS & TARGET ROLES IN PROFILE.
                  </p>
                  <Link
                    href="/dashboard/profile"
                    className="inline-block px-4 py-2 rounded-full bg-black text-white text-[10.5px] font-bold"
                  >
                    COMPLETE PROFILE
                  </Link>
                </div>
              )}
            </div>

            <DashboardFooterLinks />
          </div>
        </div>
      </div>

      {mobileDrawerOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className="fixed inset-x-0 bottom-0 z-50 lg:hidden flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA]"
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
            <div className="overflow-y-auto overscroll-contain flex-1 space-y-4 pb-6 px-3">
              {activeTab === "Saved" &&
                selectedSavedItem?._itemType === "job" && (
                  <JobDetail
                    job={selectedSavedItem}
                    isSaved={savedJobIds.includes(selectedSavedItem.id)}
                    onSaveToggle={saveToggle}
                  />
                )}
              {activeTab === "Applied" && selectedAppliedApp && (
                <AppliedJobDetailCard
                  app={selectedAppliedApp}
                  job={jobsById[selectedAppliedApp.jobId]}
                  userData={userData}
                  isSaved={savedJobIds.includes(selectedAppliedApp.jobId)}
                  onSaveToggle={saveToggle}
                />
              )}
              {activeRightJob && (
                <JobScoreCard
                  job={activeRightJob}
                  userData={userData}
                  compact={true}
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}