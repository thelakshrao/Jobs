"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { db, auth } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  getDoc,
  doc,
} from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Briefcase, X } from "lucide-react";
import JobCard from "@/dashboardComponents/jobs/JobCard";
import JobDetail from "@/dashboardComponents/jobs/JobDetail";
import DashboardProfileCard from "@/dashboardComponents/DashboardProfileCard";
import AdsBox from "@/dashboardComponents/AdsBox";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import { computeCompletedItems } from "@/lib/Computecompleteditems";
import { STRENGTH_ITEMS } from "@/profileComponents/ProfileStrength";

const DESKTOP_MIN = 1024;
const TABLET_MIN = 630;
const WIDE_MIN = 435;
const MOBILE_JOB_LIMIT = 6;
const COLUMN_HEIGHT = "calc(100vh - 72px)";

function getTimestampMs(val) {
  if (!val) return 0;
  if (typeof val?.toDate === "function") return val.toDate().getTime();
  if (typeof val?.seconds === "number") return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

function getNumericSalary(job) {
  return Number(
    job.salaryMax || job.salaryMin || job.fixedSalary || job.hourlyRate || 0
  );
}

function LoginPromptModal({ onClose, router }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/50 uppercase"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#EFEFEA] p-6 w-full max-w-sm shadow-2xl"
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 bg-[#FCFCFA]">
          <Briefcase size={22} className="text-[#3B82F6]" />
        </div>
        <h2 className="text-lg font-bold text-black mb-1">
          Sign in to continue
        </h2>
        <p className="text-xs text-[#4A4A48] mb-5">
          Create an account or sign in to save jobs, apply, and track your
          applications.
        </p>
        <div className="flex gap-2.5">
          <button
            onClick={() => router.push("/login")}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-[#3B82F6] hover:bg-black transition-colors cursor-pointer"
          >
            Sign in
          </button>
          <button
            onClick={() => router.push("/signup")}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold border border-[#EFEFEA] bg-white text-black hover:bg-[#FCFCFA] transition-colors cursor-pointer"
          >
            Sign up
          </button>
        </div>
      </div>
    </div>
  );
}

function WelcomeCard({ router, small }) {
  return (
    <div
      className={`rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] text-center ${small ? "p-3.5" : "p-5"
        }`}
    >
      <p
        className={`font-bold text-black mb-1 ${small ? "text-[12.5px]" : "text-sm"
          }`}
      >
        WELCOME TO JOBS ABROAD
      </p>
      <p
        className={`font-normal text-[#4A4A48] ${small ? "text-[11px] mb-3" : "text-xs mb-4"
          }`}
      >
        SIGN IN TO VIEW YOUR PROFILE & APPLY
      </p>
      <button
        type="button"
        onClick={() => router.push("/login")}
        className={`w-full rounded-xl bg-[#3B82F6] hover:bg-black text-white font-bold transition-colors cursor-pointer ${small ? "py-2 text-[11px]" : "py-2.5 text-xs"
          }`}
      >
        SIGN IN
      </button>
    </div>
  );
}

export default function DashboardHome() {
  const router = useRouter();

  const [width, setWidth] = useState(1280);
  const [authed, setAuthed] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [userProfile, setUserProfile] = useState(null);
  const [experiences, setExperiences] = useState([]);
  const [simpleEmployers, setSimpleEmployers] = useState([]);
  const [strengthPercent, setStrengthPercent] = useState(0);

  const [loading, setLoading] = useState(true);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  const [activeFilters, setActiveFilters] = useState({
    title: "",
    location: "",
    salary: "",
    sortBy: "",
  });

  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (width >= DESKTOP_MIN) setMobileDrawerOpen(false);
  }, [width]);

  useEffect(() => {
    const onJobSearch = (e) => {
      const detail = e.detail || {};
      setActiveFilters((prev) => ({
        ...prev,
        title: detail.title ?? "",
        location: detail.location ?? "",
        salary: detail.salary ?? "",
        sortBy: detail.sortBy ?? "",
      }));
    };
    window.addEventListener("jobSearch", onJobSearch);
    return () => window.removeEventListener("jobSearch", onJobSearch);
  }, []);

  const isSearching = Boolean(
    activeFilters.title.trim() ||
    activeFilters.location.trim() ||
    activeFilters.salary.trim() ||
    (activeFilters.sortBy && activeFilters.sortBy !== "Latest")
  );

  const filteredJobs = useMemo(() => {
    const q = activeFilters.title.trim().toLowerCase();
    const loc = activeFilters.location.trim().toLowerCase();

    const list = jobs.filter((job) => {
      const matchesTitle =
        !q ||
        job.title?.toLowerCase().includes(q) ||
        job.companyName?.toLowerCase().includes(q) ||
        job.skills?.some((s) => s.toLowerCase().includes(q));

      const fullLoc = [job.location, job.targetCountry]
        .filter(Boolean)
        .join(", ")
        .toLowerCase();
      const matchesLoc = !loc || loc === "anywhere" || fullLoc.includes(loc);

      return matchesTitle && matchesLoc;
    });

    if (activeFilters.sortBy === "Highest Salary") {
      return [...list].sort(
        (a, b) => getNumericSalary(b) - getNumericSalary(a)
      );
    }
    return [...list].sort(
      (a, b) =>
        getTimestampMs(b.publishedAt || b.createdAt) -
        getTimestampMs(a.publishedAt || a.createdAt)
    );
  }, [jobs, activeFilters]);

  useEffect(() => {
    if (filteredJobs.length === 0) {
      setSelectedJob(null);
    } else if (
      !selectedJob ||
      !filteredJobs.some((j) => j.id === selectedJob.id)
    ) {
      setSelectedJob(filteredJobs[0]);
    }
  }, [filteredJobs, selectedJob]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      const today = new Date().toISOString().split("T")[0];

      if (!user) {
        setAuthed(false);
        try {
          const jobsSnap = await getDocs(
            query(collection(db, "jobs"), where("status", "==", "Open"))
          );
          const loaded = jobsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((job) => {
              if (job.status === "closed" || job.status === "draft")
                return false;
              if (job.applicationDeadline && job.applicationDeadline < today)
                return false;
              return true;
            });
          setJobs(loaded);
          setSelectedJob(loaded[0] || null);
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
        return;
      }

      setAuthed(true);
      try {
        const [jobsSnap, savedSnap, userSnap] = await Promise.all([
          getDocs(query(collection(db, "jobs"), where("status", "==", "Open"))),
          getDocs(
            query(
              collection(db, "savedJobs"),
              where("applicantUid", "==", user.uid)
            )
          ),
          getDoc(doc(db, "users", user.uid)),
        ]);

        const loaded = jobsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((job) => {
            if (job.status === "closed" || job.status === "draft")
              return false;
            if (job.applicationDeadline && job.applicationDeadline < today)
              return false;
            return true;
          });

        setJobs(loaded);
        setSelectedJob(loaded[0] || null);
        setSavedJobs(savedSnap.docs.map((d) => d.data().jobId));

        if (userSnap.exists()) {
          const data = userSnap.data();
          const about = data.about || {};
          const exps = data.experiences || [];
          const edus = data.educations || [];
          const resumeURL =
            data.resumeURL || data.resume?.url || data.resumeUrl || "";

          setUserProfile(data);
          setExperiences(exps);
          setSimpleEmployers(data.simpleEmployers || []);

          const completed = computeCompletedItems({
            profile: {
              name: data.name || data.firstName || "",
              title: data.title || about.currentRole || "",
              location: data.location || about.location || "",
              phone: data.phone || data.phoneNumber || about.phone || "",
              email: data.email || "",
              linkedin: data.linkedin || about.linkedin || "",
              github: data.github || about.github || "",
              portfolio: data.portfolio || about.portfolio || "",
              twitter: data.twitter || about.twitter || "",
            },
            about,
            experiences: exps,
            educations: edus,
            resumeURL,
          });

          const doneCount = STRENGTH_ITEMS.filter(
            (i) => completed[i.key]
          ).length;
          const pct =
            STRENGTH_ITEMS.length === 0
              ? 0
              : Math.round((doneCount / STRENGTH_ITEMS.length) * 100);
          setStrengthPercent(pct);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const handleCardClick = (job) => {
    setSelectedJob(job);
    if (window.innerWidth < DESKTOP_MIN) setMobileDrawerOpen(true);
  };

  const handleSaveToggle = (id) => {
    if (!auth.currentUser) {
      setShowLoginPrompt(true);
      return;
    }
    setSavedJobs((prev) =>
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

  const isDesktop = width >= DESKTOP_MIN;
  const isTablet = width >= TABLET_MIN && width < DESKTOP_MIN;
  const isMobile = width < TABLET_MIN;

  const profileVariant = isDesktop
    ? "default"
    : isTablet
      ? "compact"
      : width >= WIDE_MIN
        ? "wide"
        : "mini";
  const footerVariant =
    width >= 1190 ? "default" : isDesktop ? "stacked" : "compact";

  const viewAllHref = (() => {
    const params = new URLSearchParams();
    const t = activeFilters.title.trim();
    const l = activeFilters.location.trim();
    if (t) params.set("q", t);
    if (l && l.toLowerCase() !== "anywhere") params.set("location", l);
    const s = params.toString();
    return s ? `/dashboard/jobs?${s}` : "/dashboard/jobs";
  })();

  const profileBlock =
    authed === true && userProfile ? (
      <DashboardProfileCard
        profile={userProfile}
        strengthPercent={strengthPercent}
        experiences={experiences}
        simpleEmployers={simpleEmployers}
        variant={profileVariant}
      />
    ) : (
      <WelcomeCard router={router} small={!isDesktop} />
    );

  const jobsHeader = (
    <div className="rounded-full bg-black text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
      <span className="text-xs font-bold tracking-wider whitespace-nowrap">
        {isSearching ? "SEARCH RESULT" : "JOBS"}
      </span>
      <span className="text-[11px] font-normal text-neutral-300 whitespace-nowrap">
        {filteredJobs.length} {filteredJobs.length === 1 ? "JOB" : "JOBS"}{" "}
        FOUND
      </span>
    </div>
  );

  const emptyJobs = (
    <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-8 text-center">
      <p className="text-sm font-bold text-black">NO JOBS FOUND</p>
      <p className="text-xs font-normal text-[#4A4A48] mt-1">
        TRY DIFFERENT KEYWORDS OR LOCATION
      </p>
    </div>
  );

  const renderCards = (list) =>
    list.map((job) => (
      <JobCard
        key={job.id}
        job={job}
        isSelected={selectedJob?.id === job.id}
        isSaved={savedJobs.includes(job.id)}
        onClick={() => handleCardClick(job)}
        onSaveToggle={handleSaveToggle}
      />
    ));

  const jobsColumnInner = (
    <>
      {jobsHeader}
      {filteredJobs.length === 0 ? (
        emptyJobs
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pb-4">
          {renderCards(filteredJobs)}
        </div>
      )}
    </>
  );

  let layout;

  if (isDesktop) {
    layout = (
      <div className="grid grid-cols-12 gap-5 items-start">
        <div
          className="col-span-3 flex flex-col gap-3 sticky top-[72px] overflow-hidden"
          style={{ height: COLUMN_HEIGHT }}
        >
          {jobsColumnInner}
        </div>

        <div
          className="col-span-6 sticky top-[72px] overflow-y-auto overscroll-contain pr-1 pb-4"
          style={{ height: COLUMN_HEIGHT }}
        >
          {selectedJob ? (
            <JobDetail
              key={selectedJob.id}
              job={selectedJob}
              isSaved={savedJobs.includes(selectedJob.id)}
              onSaveToggle={handleSaveToggle}
            />
          ) : (
            <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-12 text-center">
              <p className="text-sm font-bold text-[#4A4A48]">
                SELECT A JOB TO VIEW DETAILS
              </p>
            </div>
          )}
        </div>

        <div
          className="col-span-3 space-y-4 sticky top-[72px] overflow-y-auto overscroll-contain pr-1 pb-4"
          style={{ height: COLUMN_HEIGHT }}
        >
          {profileBlock}
          <AdsBox variant="default" />
          <DashboardFooterLinks variant={footerVariant} />
        </div>
      </div>
    );
  } else if (isTablet) {
    layout = (
      <div className="grid grid-cols-[minmax(0,1fr)_250px] gap-5 items-start">
        <div
          className="flex flex-col gap-3 sticky top-[72px] overflow-hidden"
          style={{ height: COLUMN_HEIGHT }}
        >
          {jobsColumnInner}
        </div>

        <div
          className="space-y-3 sticky top-[72px] overflow-y-auto overscroll-contain pr-1 pb-4"
          style={{ height: COLUMN_HEIGHT }}
        >
          {profileBlock}
          <AdsBox variant="compact" />
          <DashboardFooterLinks variant="compact" />
        </div>
      </div>
    );
  } else {
    const visibleJobs = filteredJobs.slice(0, MOBILE_JOB_LIMIT);
    layout = (
      <div className="flex flex-col gap-3">
        {profileBlock}
        <AdsBox variant={profileVariant} />
        {jobsHeader}
        {filteredJobs.length === 0 ? (
          emptyJobs
        ) : (
          <div className="flex flex-col gap-3">{renderCards(visibleJobs)}</div>
        )}
        <div className="flex justify-center pt-2 pb-1">
          <Link
            href={viewAllHref}
            className="text-xs font-bold text-black underline underline-offset-4 hover:text-[#3B82F6] transition-colors"
          >
            VIEW ALL JOBS
          </Link>
        </div>
        <div className="border-t border-[#EFEFEA]" />
        <DashboardFooterLinks variant={footerVariant} />
      </div>
    );
  }

  return (
    <div
      className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-0 uppercase"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <div className="max-w-[1440px] mx-auto">
        {showLoginPrompt && (
          <LoginPromptModal
            onClose={() => setShowLoginPrompt(false)}
            router={router}
          />
        )}

        {layout}
      </div>

      {mobileDrawerOpen && selectedJob && !isDesktop && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className="fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA]"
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
            <div className="overflow-y-auto overscroll-contain flex-1 pb-6">
              <JobDetail
                key={selectedJob.id}
                job={selectedJob}
                isSaved={savedJobs.includes(selectedJob.id)}
                onSaveToggle={handleSaveToggle}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}