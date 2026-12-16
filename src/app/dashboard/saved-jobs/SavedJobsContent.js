"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { Bookmark, Briefcase, MapPin, Search, HardHat, Lock } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { fetchOpenJobs } from "@/lib/jobData";
import JobCard, { getCompanyMonogram, timeAgo } from "@/dashboardComponents/jobs/JobCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";
import JobScoreCard, { JobsBlackHeaderBar } from "@/dashboardComponents/jobs/JobScoreCard";
import AppliedJobDetailCard from "@/dashboardComponents/jobs/AppliedJobDetailCard";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import { MobileDrawer, Spinner } from "@/dashboardComponents/ui";
import { buildProfile, getRecommendedJobs } from "@/lib/jobRecommendations";

const COLUMN_HEIGHT = "calc(100vh - 172px)";
const BOX = "rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA]";
const PILL = "bg-black text-white border border-black hover:bg-white hover:text-black text-xs font-bold transition-colors";
const ITEM = "rounded-2xl border p-4 cursor-pointer transition-all bg-[#FCFCFA] shrink-0";
const LIST = "flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4";
const STATUS = {
  REJECTED: "bg-red-50 text-red-600 border-red-200",
  HIRED: "bg-green-50 text-green-700 border-green-200",
  SHORTLISTED: "bg-green-50 text-green-700 border-green-200",
};
const ms = (v) => (v?.toDate ? v.toDate() : new Date(v || 0)).getTime();
const loadDoc = async (col, id) => {
  const snap = await getDoc(doc(db, col, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};
const mine = (col, uid) => getDocs(query(collection(db, col), where("applicantUid", "==", uid)));

const Empty = ({ icon: Icon, title, text }) => (
  <div className={`${BOX} p-8 text-center`}>
    <div className="w-12 h-12 rounded-2xl bg-white border border-[#EFEFEA] flex items-center justify-center mx-auto mb-3">
      <Icon size={20} className="text-[#3B82F6]" />
    </div>
    <p className="text-sm font-bold text-black">{title}</p>
    <p className="text-xs font-normal text-[#4A4A48] mt-1 mb-4">{text}</p>
    <Link href="/dashboard/jobs" className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-full ${PILL}`}>
      <Search size={13} />
      BROWSE JOBS
    </Link>
  </div>
);

const Hint = ({ children }) => (
  <div className={`${BOX} p-12 text-center`}>
    <p className="text-sm font-bold text-[#4A4A48]">{children}</p>
  </div>
);

export default function MyJobsPage() {
  const router = useRouter();
  const tab = useSearchParams().get("tab") === "Applied" ? "Applied" : "Saved";
  const [savedItems, setSavedItems] = useState([]);
  const [applied, setApplied] = useState([]);
  const [jobsById, setJobsById] = useState({});
  const [openJobs, setOpenJobs] = useState([]);
  const [userData, setUserData] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [selSaved, setSelSaved] = useState(null);
  const [selApplied, setSelApplied] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) return router.replace("/login");
        try {
          const [userSnap, savedSnap, projSnap, appliedSnap, open] = await Promise.all([
            getDoc(doc(db, "users", user.uid)),
            mine("savedJobs", user.uid),
            mine("savedProjects", user.uid),
            mine("applications", user.uid),
            fetchOpenJobs(),
          ]);
          const today = new Date().toISOString().split("T")[0];
          const map = Object.fromEntries(open.map((j) => [j.id, j]));
          const need = async (id) => (map[id] ||= await loadDoc("jobs", id));

          const jobIds = savedSnap.docs.map((d) => d.data().jobId);
          const jobs = (await Promise.all(jobIds.map(need))).filter(Boolean).map((job) => ({
            ...job,
            _itemType: "job",
            isClosed: ["closed", "draft"].includes(job.status) || Boolean(job.applicationDeadline && job.applicationDeadline < today),
          }));
          const projects = (await Promise.all(projSnap.docs.map((d) => loadDoc("projects", d.data().projectId))))
            .filter(Boolean)
            .map((p) => ({ ...p, _itemType: "project", isClosed: p.deadline && p.deadline < today }));
          const apps = appliedSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.appliedAt) - ms(a.appliedAt));
          await Promise.all(apps.filter((a) => a.jobId).map((a) => need(a.jobId)));

          if (userSnap.exists()) setUserData(userSnap.data());
          setOpenJobs(open);
          setSavedIds(jobIds);
          setSavedItems([...jobs, ...projects]);
          setJobsById(map);
          setApplied(apps);
          setSelSaved(jobs[0] || projects[0] || null);
          setSelApplied(apps[0] || null);
        } catch (err) {
          console.error("My jobs fetch error:", err);
        } finally {
          setLoading(false);
        }
      }),
    [router]
  );

  const recommended = useMemo(
    () => (userData && openJobs.length ? getRecommendedJobs(openJobs, buildProfile(userData)).slice(0, 4) : []),
    [userData, openJobs]
  );

  const scoreJob = useMemo(() => {
    if (tab === "Saved") return selSaved?._itemType === "job" ? selSaved : null;
    if (!selApplied) return null;
    return jobsById[selApplied.jobId] || { id: selApplied.jobId, title: selApplied.jobTitle, companyName: selApplied.companyName, location: selApplied.applicantLocation };
  }, [tab, selSaved, selApplied, jobsById]);

  const saveToggle = (id) => setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const choose = (setter) => (item) => {
    setter(item);
    if (window.innerWidth < 1024) setDrawer(true);
  };
  const ring = (selected) => (selected ? "border-black" : "border-[#EFEFEA] hover:border-black/50");

  if (loading) return <Spinner />;

  const savedList = (
    <div className={LIST}>
      {savedItems.map((item) =>
        item._itemType === "job" ? (
          <JobCard key={item.id} job={item} isSelected={selSaved?.id === item.id} isSaved={savedIds.includes(item.id)} onClick={() => choose(setSelSaved)(item)} onSaveToggle={saveToggle} />
        ) : (
          <div key={item.id} onClick={() => choose(setSelSaved)(item)} className={`${ITEM} ${ring(selSaved?.id === item.id)}`}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                {item.isClosed ? <Lock size={16} /> : <HardHat size={16} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-[#4A4A48] truncate">{item.company || "PROJECT"}</p>
                <h3 className="text-sm font-bold text-black truncate mt-0.5">{item.title}</h3>
                {(item.location || item.state) && (
                  <p className="text-[11px] font-normal text-[#4A4A48] truncate mt-0.5">{[item.location, item.state].filter(Boolean).join(", ")}</p>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );

  const appliedList = (
    <div className={LIST}>
      {applied.map((app) => {
        const job = jobsById[app.jobId];
        const company = job?.companyName || app.companyName || "COMPANY";
        const logo = job?.companyLogo || job?.logoURL || app.companyLogo || "";
        const when = timeAgo(app.appliedAt);
        const status = (app.status || "Applied").toUpperCase();
        return (
          <div key={app.id} onClick={() => choose(setSelApplied)(app)} className={`${ITEM} ${ring(selApplied?.id === app.id)}`}>
            <div className="flex items-start gap-3">
              {logo ? (
                <img src={logo} alt={company} className="w-11 h-11 rounded-xl object-cover bg-white border border-[#EFEFEA] shrink-0" />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#3B82F6] text-white flex items-center justify-center text-sm font-bold shrink-0">{getCompanyMonogram(company)}</div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[#4A4A48] truncate">{company}</p>
                <h3 className="text-[14.5px] font-bold text-black leading-snug truncate mt-0.5">{job?.title || app.jobTitle || app.projectTitle || "ROLE"}</h3>
                {app.applicantLocation && (
                  <p className="text-[11px] font-normal text-[#4A4A48] truncate mt-0.5 flex items-center gap-1">
                    <MapPin size={10} />
                    {app.applicantLocation}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#EFEFEA]">
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS[status] || "bg-white text-black border-[#EFEFEA]"}`}>{status}</span>
              {when && <span className="text-[10.5px] font-normal text-[#4A4A48]">APPLIED {when}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );

  const appliedDetail = selApplied && (
    <AppliedJobDetailCard
      key={selApplied.id}
      app={selApplied}
      job={jobsById[selApplied.jobId]}
      userData={userData}
      isSaved={savedIds.includes(selApplied.jobId)}
      onSaveToggle={saveToggle}
    />
  );
  const jobDetail = selSaved?._itemType === "job" && (
    <JobDetail key={selSaved.id} job={selSaved} isSaved={savedIds.includes(selSaved.id)} onSaveToggle={saveToggle} />
  );

  return (
    <div className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-0 uppercase" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-3 flex flex-col gap-3 lg:sticky lg:top-36 overflow-hidden" style={{ height: COLUMN_HEIGHT }}>
          <div className="shrink-0">
            <JobsBlackHeaderBar activeTab={tab === "Saved" ? "saved" : "applied"} count={tab === "Saved" ? savedItems.length : applied.length} />
          </div>
          {tab === "Saved" ? (
            savedItems.length ? savedList : <Empty icon={Bookmark} title="NO SAVED JOBS YET" text="SAVE JOBS YOU ARE INTERESTED IN TO VIEW THEM HERE." />
          ) : applied.length ? (
            appliedList
          ) : (
            <Empty icon={Briefcase} title="NO APPLICATIONS YET" text="JOBS YOU APPLY TO WILL APPEAR HERE WITH LIVE STATUS." />
          )}
        </div>

        <div className="hidden lg:block lg:col-span-6 sticky top-36 overflow-y-auto overscroll-contain pr-1 pb-4" style={{ height: COLUMN_HEIGHT }}>
          {tab === "Saved" ? (
            !selSaved ? (
              <Hint>SELECT A SAVED JOB TO VIEW DETAILS</Hint>
            ) : (
              jobDetail || (
                <div className={`${BOX} p-6`}>
                  <p className="text-xs font-bold text-[#4A4A48]">{selSaved.company || "SAVED PROJECT"}</p>
                  <h2 className="text-xl font-bold text-black mt-1">{selSaved.title}</h2>
                  <p className="text-xs font-normal text-[#4A4A48] mt-3 normal-case leading-relaxed">{selSaved.description || "Click below to view full project details."}</p>
                  <Link href={`/dashboard/projects?projectId=${selSaved.id}`} className={`inline-block mt-5 px-6 py-2.5 rounded-full ${PILL}`}>OPEN PROJECT</Link>
                </div>
              )
            )
          ) : (
            appliedDetail || <Hint>SELECT AN APPLICATION TO VIEW STATUS</Hint>
          )}
        </div>

        <div className="lg:col-span-3 space-y-5 lg:sticky lg:top-36 overflow-y-auto overscroll-contain pr-1 pb-4" style={{ height: COLUMN_HEIGHT }}>
          {scoreJob && <JobScoreCard job={scoreJob} userData={userData} compact />}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold tracking-wider text-black">RECOMMENDED FOR YOU</h2>
              <Link href="/dashboard/jobs/recommended" className="text-[10.5px] font-bold text-[#3B82F6] hover:underline">SEE ALL</Link>
            </div>
            {recommended.length ? (
              <div className="flex flex-col gap-3">
                {recommended.map(({ job, reason }) => (
                  <JobCard key={job.id} job={job} reason={reason} isSelected={false} isSaved={savedIds.includes(job.id)} onClick={() => router.push(`/dashboard/jobs?jobId=${job.id}`)} onSaveToggle={saveToggle} />
                ))}
              </div>
            ) : (
              <div className={`${BOX} p-5 text-center`}>
                <p className="text-xs font-bold text-black">NO RECOMMENDATIONS YET</p>
                <p className="text-[11px] font-normal text-[#4A4A48] mt-1 mb-3">UPDATE YOUR SKILLS & TARGET ROLES IN PROFILE.</p>
                <Link href="/dashboard/profile" className="inline-block px-4 py-2 rounded-full bg-black text-white text-[10.5px] font-bold">COMPLETE PROFILE</Link>
              </div>
            )}
          </div>
          <DashboardFooterLinks />
        </div>
      </div>

      {drawer && (
        <MobileDrawer onClose={() => setDrawer(false)} breakpoint={1024} hideClass="lg:hidden" bodyClass="space-y-4 px-3">
          {tab === "Saved" ? jobDetail : appliedDetail}
          {scoreJob && <JobScoreCard job={scoreJob} userData={userData} compact />}
        </MobileDrawer>
      )}
    </div>
  );
}