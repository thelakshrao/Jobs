"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
} from "firebase/firestore";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";
import {
  Briefcase,
  Users,
  Building2,
  FileEdit,
  UserPlus,
  Plus,
  Clock,
  X,
  ArrowRight,
  Search,
  Bell,
  Mail,
  SearchX,
  ChevronDown,
  TrendingUp,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const LAST_SEEN_KEY = "adminLastSeenActivityMs";

const STATUS_STYLE = {
  Open: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    dot: "bg-emerald-500",
  },
  Active: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    dot: "bg-emerald-500",
  },
  Paused: {
    pill: "bg-amber-50 text-amber-700 border-amber-200/70",
    dot: "bg-amber-500",
  },
  Closed: {
    pill: "bg-rose-50 text-rose-600 border-rose-200/70",
    dot: "bg-rose-500",
  },
  Draft: {
    pill: "bg-black/5 text-black/70 border-black/10",
    dot: "bg-black/40",
  },
};

const ACTIVITY_FETCH_LIMIT = 30;
const ACTIVITY_CARD_LIMIT = 8;

function timeAgo(dateInput) {
  if (!dateInput) return "";
  const date =
    typeof dateInput?.toDate === "function"
      ? dateInput.toDate()
      : new Date(dateInput);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function eventTimeMs(time) {
  return typeof time?.toDate === "function"
    ? time.toDate().getTime()
    : new Date(time).getTime();
}

function getInitials(name) {
  if (!name) return "JA";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function ActivityIcon({ type }) {
  const isJob = type === "job";
  return (
    <div className="relative w-9 h-9 rounded-xl flex items-center justify-center shrink-0 z-10 bg-[#FCFCFA] border border-black/10">
      {isJob ? (
        <Briefcase size={15} style={{ color: BRAND_BLUE }} />
      ) : (
        <UserPlus size={15} className="text-[#000000]" />
      )}
      {isJob && (
        <span
          className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center ring-2 ring-white"
          style={{ backgroundColor: BRAND_BLUE }}
        >
          <Plus size={8} strokeWidth={3} className="text-white" />
        </span>
      )}
    </div>
  );
}

function ActivityRow({ event, showConnector }) {
  return (
    <div className="relative px-5 py-3.5 flex gap-3.5 hover:bg-[#FCFCFA] transition-colors">
      {showConnector && (
        <span className="absolute left-[37px] top-12 bottom-0 w-px bg-black/10" />
      )}
      <ActivityIcon type={event.type} />
      <div className="min-w-0 pt-0.5 flex-1">
        <p className="text-[13px] font-semibold text-[#000000] leading-snug">
          {event.text}
        </p>
        <p className="text-[11px] text-black/45 font-semibold mt-1 flex items-center gap-1">
          <Clock size={10} />
          {timeAgo(event.time)}
        </p>
      </div>
    </div>
  );
}

function ActivityModal({ events, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 backdrop-blur-xs px-4 py-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-black/10 flex items-center justify-between shrink-0 bg-[#FCFCFA]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#000000]">
              All Platform Activity
            </h2>
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#000000] text-[#FCFCFA]">
              {events.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-black/50 hover:bg-black/5 hover:text-[#000000] transition cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="divide-y divide-black/6 overflow-y-auto">
          {events.length === 0 ? (
            <div className="p-10 text-center text-sm text-black/45 font-medium">
              No activity yet.
            </div>
          ) : (
            events.map((event, i) => (
              <ActivityRow
                key={`${event.type}-${event.id}`}
                event={event}
                showConnector={i < events.length - 1}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [staffData, setStaffData] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  const [loadingStats, setLoadingStats] = useState(true);
  const [stats, setStats] = useState({
    totalJobs: 0,
    totalApplicants: 0,
    totalEmployers: 0,
    draftJobs: 0,
  });
  const [recentJobs, setRecentJobs] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [lastSeenActivityMs, setLastSeenActivityMs] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setCollapsed(getStoredSidebarCollapsed());
    const storedSeen = Number(localStorage.getItem(LAST_SEEN_KEY) || 0);
    if (!Number.isNaN(storedSeen)) setLastSeenActivityMs(storedSeen);

    const handler = () => setCollapsed(getStoredSidebarCollapsed());
    window.addEventListener(TOGGLE_EVENT, handler);
    return () => window.removeEventListener(TOGGLE_EVENT, handler);
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        router.replace("/admin");
        return;
      }
      try {
        const snap = await getDoc(doc(db, "admin_staff", user.uid));
        if (!snap.exists() || snap.data().status !== "active") {
          await signOut(auth);
          router.replace("/admin");
          return;
        }
        setStaffData({
          ...snap.data(),
          email: snap.data().email || user.email,
        });
        setChecking(false);
      } catch (err) {
        console.error(err);
        router.replace("/admin");
      }
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (checking) return;

    const loadData = async () => {
      setLoadingStats(true);
      try {
        const jobsCol = collection(db, "jobs");
        const employersCol = collection(db, "employers");
        const applicationsCol = collection(db, "applications");
        const usersCol = collection(db, "users");

        const [
          jobsCountSnap,
          employersCountSnap,
          applicantsCountSnap,
          draftCountSnap,
        ] = await Promise.all([
          getCountFromServer(jobsCol),
          getCountFromServer(employersCol),
          getCountFromServer(usersCol),
          getCountFromServer(query(jobsCol, where("status", "==", "Draft"))),
        ]);

        setStats({
          totalJobs: jobsCountSnap.data().count,
          totalEmployers: employersCountSnap.data().count,
          totalApplicants: applicantsCountSnap.data().count,
          draftJobs: draftCountSnap.data().count,
        });

        const recentJobsQ = query(
          jobsCol,
          orderBy("createdAt", "desc"),
          limit(8),
        );
        const recentJobsSnap = await getDocs(recentJobsQ);
        const recentJobsLoaded = recentJobsSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const today = new Date().toISOString().split("T")[0];
        const expiredRecent = recentJobsLoaded.filter(
          (job) =>
            job.status === "Open" &&
            job.applicationDeadline &&
            job.applicationDeadline < today,
        );
        if (expiredRecent.length > 0) {
          await Promise.all(
            expiredRecent.map((job) =>
              updateDoc(doc(db, "jobs", job.id), {
                status: "Closed",
                updatedAt: new Date().toISOString(),
              }),
            ),
          );
        }
        setRecentJobs(
          recentJobsLoaded.map((job) =>
            expiredRecent.some((ej) => ej.id === job.id)
              ? { ...job, status: "Closed" }
              : job,
          ),
        );

        const recentAppsQ = query(
          applicationsCol,
          orderBy("appliedAt", "desc"),
          limit(ACTIVITY_FETCH_LIMIT),
        );
        const recentAppsSnap = await getDocs(recentAppsQ);
        const appEvents = recentAppsSnap.docs.map((d) => {
          const data = d.data();
          return {
            type: "application",
            id: d.id,
            text: `${data.applicantName || "Someone"} applied to ${data.jobTitle || "a job"
              } at ${data.companyName || "a company"}`,
            time: data.appliedAt,
          };
        });

        const jobPostEventsQ = query(
          jobsCol,
          orderBy("createdAt", "desc"),
          limit(ACTIVITY_FETCH_LIMIT),
        );
        const jobPostSnap = await getDocs(jobPostEventsQ);
        const jobEvents = jobPostSnap.docs.map((d) => {
          const data = d.data();
          return {
            type: "job",
            id: d.id,
            text: `${data.companyName || "An employer"} posted a new job: ${data.title || "Untitled"
              }`,
            time: data.createdAt,
          };
        });

        const merged = [...appEvents, ...jobEvents]
          .filter((e) => e.time)
          .sort((a, b) => eventTimeMs(b.time) - eventTimeMs(a.time))
          .slice(0, ACTIVITY_FETCH_LIMIT);

        setRecentActivity(merged);
      } catch (err) {
        console.error("Error loading admin dashboard data:", err);
      } finally {
        setLoadingStats(false);
      }
    };

    loadData();
  }, [checking]);

  const latestActivityMs = useMemo(() => {
    if (recentActivity.length === 0) return 0;
    return eventTimeMs(recentActivity[0].time);
  }, [recentActivity]);

  const hasUnreadActivity = latestActivityMs > lastSeenActivityMs;

  const handleOpenActivity = () => {
    if (latestActivityMs > 0) {
      setLastSeenActivityMs(latestActivityMs);
      localStorage.setItem(LAST_SEEN_KEY, String(latestActivityMs));
    }
    setShowActivityModal(true);
  };

  const greetingLabel = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [],
  );

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return recentJobs;
    return recentJobs.filter((job) =>
      [job.title, job.companyName, job.department]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(term)),
    );
  }, [recentJobs, search]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-7 h-7 border-[3px] border-black/15 border-t-[#3B82F6] rounded-full animate-spin" />
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Jobs",
      value: stats.totalJobs,
      icon: Briefcase,
      note: "Across all employers",
    },
    {
      label: "Total Applicants",
      value: stats.totalApplicants,
      icon: Users,
      note: "Registered job seekers",
    },
    {
      label: "Total Employers",
      value: stats.totalEmployers,
      icon: Building2,
      note: "Verified companies",
    },
    {
      label: "Draft Jobs",
      value: stats.draftJobs,
      icon: FileEdit,
      note: "Pending publication",
    },
  ];

  const activityForCard = recentActivity.slice(0, ACTIVITY_CARD_LIMIT);
  const firstName = staffData?.name?.split(" ")[0] || "Admin";

  return (
    <>
      <AdminSidebar />
      <main
        className={`pt-14 md:pt-0 min-h-screen bg-[#FCFCFA] text-[#000000] transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"
          }`}
      >
        <header className="sticky top-14 md:top-0 z-30 bg-[#FCFCFA]/90 backdrop-blur-md border-b border-black/8 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="relative w-full max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search jobs, employers, or departments..."
              className="w-full pl-10 pr-4 py-2 rounded-full border border-black/12 bg-white text-xs sm:text-sm font-medium text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 transition"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenActivity}
              title={
                hasUnreadActivity
                  ? "New Activity Notifications"
                  : "All caught up"
              }
              className="relative w-9 h-9 rounded-full bg-white border border-black/12 flex items-center justify-center text-[#000000] hover:border-black/30 transition cursor-pointer"
            >
              <Bell size={16} />
              {hasUnreadActivity && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: BRAND_BLUE }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => router.push("/admin/dashboard/mailbox")}
              title="Internal Team Mailbox"
              className="relative w-9 h-9 rounded-full bg-white border border-black/12 flex items-center justify-center text-[#000000] hover:border-[#3B82F6] hover:text-[#3B82F6] transition cursor-pointer"
            >
              <Mail size={16} />
            </button>

            <button
              type="button"
              onClick={() => router.push("/admin/dashboard/settings")}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-white border border-black/12 hover:border-black/25 transition cursor-pointer"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white shrink-0"
                style={{ backgroundColor: BRAND_BLUE }}
              >
                {getInitials(staffData?.name)}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-extrabold text-[#000000] leading-tight">
                  {staffData?.name || "Admin"}
                </p>
                <p className="text-[10px] font-medium text-black/50 leading-tight">
                  {staffData?.email || staffData?.employee_id || "Staff"}
                </p>
              </div>
              <ChevronDown
                size={13}
                className="hidden sm:block text-black/45 ml-0.5"
              />
            </button>
          </div>
        </header>

        <div className="px-4 sm:px-8 py-6 sm:py-7 max-w-[1440px] mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-black/45">
                {todayLabel}
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight mt-0.5">
                Dashboard
              </h1>
            </div>
          </div>

          <section
            className="relative rounded-3xl border border-black/12 p-5 sm:p-7 overflow-hidden shadow-xs"
            style={{
              background:
                "linear-gradient(135deg, #FFFFFF 0%, #FCFCFA 58%, rgba(59,130,246,0.14) 100%)",
            }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="relative w-14 h-14 rounded-full bg-[#FCFCFA] border-2 border-[#3B82F6] flex items-center justify-center shrink-0 shadow-xs">
                  <span className="text-lg font-extrabold tracking-tight text-[#000000]">
                    {getInitials(staffData?.name)}
                  </span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight">
                      {greetingLabel}, {firstName}
                    </h2>
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: "#3B82F61A",
                        color: BRAND_BLUE,
                      }}
                    >
                      <TrendingUp size={11} />
                      Live Operations
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-black/60 font-medium mt-0.5">
                    Here&apos;s what&apos;s happening across Jobs Abroad today.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => router.push("/admin/dashboard/admincreatejob")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer"
                >
                  <Plus size={14} />
                  Create Job
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/admin/dashboard/jobs")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-black/15 text-[#000000] text-xs font-extrabold hover:bg-[#FCFCFA] transition cursor-pointer"
                >
                  View All Jobs
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {statCards.map(({ label, value, icon: Icon, note }) => (
                <div
                  key={label}
                  className="bg-white/95 backdrop-blur-xs rounded-2xl p-4 sm:p-5 border border-black/10 hover:border-[#3B82F6]/50 transition-all"
                >
                  <div className="flex items-center gap-2 mb-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: "#3B82F61A" }}
                    >
                      <Icon size={14} style={{ color: BRAND_BLUE }} />
                    </div>
                    <span className="text-xs font-bold text-black/65">
                      {label}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums tracking-tight">
                      {loadingStats ? "—" : value.toLocaleString()}
                    </p>
                  </div>
                  <p className="text-[11px] font-medium text-black/45 mt-1">
                    {note}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-black/12 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-black/8 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-extrabold text-[#000000]">
                    Recent Job Listings
                  </h2>
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-[#000000] text-[#FCFCFA]">
                    {filteredJobs.length}
                  </span>
                </div>
                {search && (
                  <span className="text-[11px] font-semibold text-black/50 truncate">
                    Matching &ldquo;{search}&rdquo;
                  </span>
                )}
              </div>

              {loadingStats ? (
                <div className="p-10 text-center text-sm text-black/45 font-medium">
                  Loading listings…
                </div>
              ) : recentJobs.length === 0 ? (
                <div className="p-10 text-center text-sm text-black/45 font-medium">
                  No jobs posted yet.
                </div>
              ) : filteredJobs.length === 0 ? (
                <div className="p-10 flex flex-col items-center text-center gap-2">
                  <SearchX size={22} className="text-black/30" />
                  <p className="text-sm text-black/50 font-medium">
                    No jobs match &ldquo;{search}&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] font-extrabold text-black/45 uppercase tracking-wider border-b border-black/6 bg-[#FCFCFA]">
                        <th className="px-6 py-3">Job &amp; Employer</th>
                        <th className="px-4 py-3 hidden sm:table-cell">
                          Department
                        </th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-6 py-3 text-right">Applicants</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/6">
                      {filteredJobs.map((job) => {
                        const statusCfg = STATUS_STYLE[job.status] || {
                          pill: "bg-black/5 text-black/70 border-black/10",
                          dot: "bg-black/40",
                        };
                        return (
                          <tr
                            key={job.id}
                            onClick={() =>
                              router.push("/admin/dashboard/jobs")
                            }
                            className="hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                          >
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-xl bg-[#000000] text-[#FCFCFA] flex items-center justify-center text-[11px] font-extrabold shrink-0">
                                  {getInitials(job.companyName || job.title)}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-extrabold text-[#000000] truncate">
                                    {job.title || "Untitled"}
                                  </p>
                                  <p className="text-xs font-medium text-black/50 truncate">
                                    {job.companyName || "—"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-black/60 hidden sm:table-cell whitespace-nowrap">
                              {job.department || "General"}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border whitespace-nowrap ${statusCfg.pill}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`}
                                />
                                {job.status || "—"}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-right font-extrabold text-[#000000] tabular-nums">
                              {job.applicants || 0}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-auto px-6 py-3 border-t border-black/8 bg-[#FCFCFA]">
                <button
                  onClick={() => router.push("/admin/dashboard/jobs")}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-extrabold py-1.5 rounded-xl hover:bg-black/5 transition cursor-pointer"
                  style={{ color: BRAND_BLUE }}
                >
                  See all jobs
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-black/12 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-black/8 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#000000]">
                  Recent Activity
                </h2>
                <span
                  className="text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  Live
                </span>
              </div>

              {loadingStats ? (
                <div className="p-10 text-center text-sm text-black/45 font-medium flex-1 flex items-center justify-center">
                  Loading activity…
                </div>
              ) : activityForCard.length === 0 ? (
                <div className="p-10 text-center text-sm text-black/45 font-medium flex-1 flex items-center justify-center">
                  No recent activity.
                </div>
              ) : (
                <div className="divide-y divide-black/6 flex-1 flex flex-col justify-between">
                  {activityForCard.map((event, i) => (
                    <ActivityRow
                      key={`${event.type}-${event.id}`}
                      event={event}
                      showConnector={i < activityForCard.length - 1}
                    />
                  ))}
                </div>
              )}

              <div className="mt-auto px-6 py-3 border-t border-black/8 bg-[#FCFCFA]">
                <button
                  onClick={handleOpenActivity}
                  disabled={recentActivity.length === 0}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-extrabold py-1.5 rounded-xl hover:bg-black/5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ color: BRAND_BLUE }}
                >
                  See all activity
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showActivityModal && (
        <ActivityModal
          events={recentActivity}
          onClose={() => setShowActivityModal(false)}
        />
      )}
    </>
  );
}