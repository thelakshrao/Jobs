"use client";
import { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { canManageApplicants } from "@/lib/employerRoles";
import EmployerSidebar, { useSidebarPad } from "@/employerComponets/EmployerSidebar";
import DashboardNavbar from "@/employerComponets/DashboardNavbar";
import ApplicantDrawer from "@/employerComponets/ApplicantDrawer";
import JobDetailsDrawer from "@/employerComponets/JobDetailsDrawer";
import JobSwitcher from "@/employerComponets/JobSwitcher";
import HiringCalendarPanel from "@/employerComponets/HiringCalendarPanel";
import {
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  Phone,
  Check,
  X,
  Info,
  Users,
  Eye,
} from "lucide-react";

const STATUS_PILLS = {
  Applied: { bg: "#f4f4f5", text: "#18181b", border: "#e4e4e7" },
  Shortlisted: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  Interview: { bg: "#fefce8", text: "#854d0e", border: "#fef08a" },
  Hired: { bg: "#ecfdf5", text: "#065f46", border: "#a7f3d0" },
  Rejected: { bg: "#fef2f2", text: "#991b1b", border: "#fecaca" },
};

const TABS = ["All", "New", "Shortlisted", "Interview", "Hired", "Rejected"];

function toMs(v) {
  if (!v) return 0;
  const d = v?.toDate ? v.toDate() : new Date(v);
  const t = d.getTime();
  return Number.isNaN(t) ? 0 : t;
}

function asText(val) {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" || typeof val === "number") return String(val);
  if (Array.isArray(val)) return val.map(asText).filter(Boolean).join(", ");
  if (typeof val === "object") {
    return (
      val.text ||
      val.label ||
      val.name ||
      val.title ||
      val.value ||
      val.summary ||
      val.description ||
      ""
    );
  }
  return "";
}

function getTitle(app) {
  return asText(app.jobTitle || app.projectTitle);
}

function getRefId(app) {
  return app.jobId || app.projectId || "";
}

function computeMatch(job, app) {
  const need = job?.skills || [];
  if (need.length === 0) return { score: null, checks: [] };

  const profileSkills = app?.profile?.skills || app?.skills || [];
  const has = (Array.isArray(profileSkills) ? profileSkills : [])
    .map((s) => asText(s).toLowerCase())
    .filter(Boolean);

  const checks = need.map((skill) => {
    const label = asText(skill);
    return {
      label,
      matched: has.includes(label.toLowerCase()),
    };
  });

  const score = Math.round(
    (100 * checks.filter((c) => c.matched).length) / need.length,
  );
  return { score, checks };
}

function timeAgo(dateVal) {
  if (!dateVal) return "—";
  const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
  if (isNaN(d.getTime())) return "—";
  const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMins < 60) return `${Math.max(1, diffMins)}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function ApplicantsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pad = useSidebarPad();

  const paramJobId =
    searchParams.get("jobId") || searchParams.get("projectId") || "";
  const rawTab = searchParams.get("tab");
  const paramTab = TABS.includes(rawTab) ? rawTab : "All";
  const paramAppId = searchParams.get("a") || "";
  const paramPanel = searchParams.get("panel") || "";
  const paramRoleOpen = searchParams.get("role") === "1";

  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState([]);
  const [jobsMap, setJobsMap] = useState({});
  const [companyRole, setCompanyRole] = useState("Owner");
  const [employerName, setEmployerName] = useState("Hiring Team");

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const updateUrlParams = (updates) => {
    const params = new URLSearchParams(searchParams.toString());
    if ("jobId" in updates) params.delete("projectId");
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === undefined || v === "") {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    });
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/employer/onboarding");
        return;
      }
      const empDoc = await getDoc(doc(db, "employers", user.uid));
      if (!empDoc.exists()) {
        router.replace("/employer/onboarding");
        return;
      }
      const empData = empDoc.data() || {};
      const companyId = empData.companyId || user.uid;
      setCompanyRole(empData.companyRole || "Owner");
      setEmployerName(empData.name || empData.companyName || "Hiring Team");
      setChecking(false);

      try {
        const [appsSnap, projAppsSnap, jobsSnap, projectsSnap] =
          await Promise.all([
            getDocs(
              query(
                collection(db, "applications"),
                where("employerUid", "==", companyId),
              ),
            ),
            getDocs(
              query(
                collection(db, "projectApplications"),
                where("employerUid", "==", companyId),
              ),
            ),
            getDocs(
              query(
                collection(db, "jobs"),
                where("employerUid", "==", companyId),
              ),
            ),
            getDocs(
              query(
                collection(db, "projects"),
                where("employerUid", "==", companyId),
              ),
            ),
          ]);

        const jMap = {};
        jobsSnap.docs.forEach((d) => {
          jMap[d.id] = { id: d.id, type: "job", ...d.data() };
        });
        projectsSnap.docs.forEach((d) => {
          jMap[d.id] = { id: d.id, type: "project", ...d.data() };
        });
        setJobsMap(jMap);

        const rawApps = [
          ...appsSnap.docs.map((d) => ({
            id: d.id,
            _collection: "applications",
            ...d.data(),
          })),
          ...projAppsSnap.docs.map((d) => ({
            id: d.id,
            type: "project",
            _collection: "projectApplications",
            ...d.data(),
          })),
        ];

        const uniqueUids = [
          ...new Set(
            rawApps
              .map((a) => a.applicantUid || a.userId || a.uid)
              .filter(Boolean),
          ),
        ];

        const profileMap = new Map();
        await Promise.all(
          uniqueUids.map(async (uid) => {
            try {
              const userSnap = await getDoc(doc(db, "users", uid));
              if (userSnap.exists()) {
                profileMap.set(uid, userSnap.data());
              }
            } catch (err) {
              console.error(`Failed to load user profile ${uid}:`, err);
            }
          }),
        );

        const mergedApps = rawApps.map((app) => {
          const uid = app.applicantUid || app.userId || app.uid;
          return {
            ...app,
            profile: uid ? profileMap.get(uid) || {} : {},
          };
        });

        setApplications(mergedApps);
      } catch (err) {
        console.error("Applicants fetch error:", err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const { jobOptions, countsMap } = useMemo(() => {
    const map = new Map();
    const counts = {};

    Object.values(jobsMap).forEach((j) => {
      map.set(j.id, j);
      counts[j.id] = 0;
    });

    applications.forEach((a) => {
      const refId = getRefId(a);
      if (!refId) return;
      counts[refId] = (counts[refId] || 0) + 1;
      if (!map.has(refId)) {
        map.set(refId, {
          id: refId,
          title: getTitle(a) || "Untitled Role",
          type: a.type || "job",
          status: "Open",
        });
      }
    });

    const sorted = Array.from(map.values()).sort(
      (a, b) => toMs(b.createdAt) - toMs(a.createdAt),
    );
    return { jobOptions: sorted, countsMap: counts };
  }, [jobsMap, applications]);

  const activeJobId =
    paramJobId &&
      (loading || jobOptions.some((j) => j.id === paramJobId))
      ? paramJobId
      : jobOptions[0]?.id || "";
  const activeJob =
    jobsMap[activeJobId] ||
    jobOptions.find((j) => j.id === activeJobId) ||
    null;

  const isSkilledRole =
    activeJob?.hiringTrack === "skilled" || activeJob?.type === "project";
  const showMatchColumn = !isSkilledRole && (activeJob?.skills?.length || 0) > 0;

  const jobApps = useMemo(() => {
    return applications.filter((a) => getRefId(a) === activeJobId);
  }, [applications, activeJobId]);

  const stats = useMemo(() => {
    return {
      total: jobApps.length,
      viewedCount: jobApps.filter((a) => Boolean(a.applicationViewedAt)).length,
      newCount: jobApps.filter(
        (a) => !a.applicationViewedAt && a.status !== "Rejected",
      ).length,
      shortlisted: jobApps.filter((a) => a.status === "Shortlisted").length,
      interview: jobApps.filter((a) => a.status === "Interview").length,
      hired: jobApps.filter((a) => a.status === "Hired").length,
      rejected: jobApps.filter((a) => a.status === "Rejected").length,
    };
  }, [jobApps]);

  const filteredApps = useMemo(() => {
    let list = [...jobApps];

    if (paramTab === "New") {
      list = list.filter(
        (a) => !a.applicationViewedAt && a.status !== "Rejected",
      );
    } else if (paramTab !== "All") {
      list = list.filter((a) => a.status === paramTab);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((a) => {
        const p = a.profile || {};
        const nestedExp =
          p.experience && !Array.isArray(p.experience) && typeof p.experience === "object"
            ? p.experience
            : {};
        const skills = p.skills || nestedExp.skills || a.skills || [];
        return (
          asText(a.applicantName || p.name || p.fullName)
            .toLowerCase()
            .includes(q) ||
          asText(p.city || p.country || a.applicantLocation)
            .toLowerCase()
            .includes(q) ||
          asText(
            p.headline ||
            p.title ||
            nestedExp.currentRole ||
            nestedExp.targetRole ||
            a.lastJobTitle,
          )
            .toLowerCase()
            .includes(q) ||
          (Array.isArray(skills) ? skills : []).some((s) =>
            asText(s).toLowerCase().includes(q),
          )
        );
      });
    }

    return list
      .map((app) => ({
        ...app,
        _match: computeMatch(activeJob, app),
      }))
      .sort((a, b) => {
        const scoreA = a._match.score ?? -1;
        const scoreB = b._match.score ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return toMs(b.appliedAt) - toMs(a.appliedAt);
      });
  }, [jobApps, paramTab, searchQuery, activeJob]);

  const avgMatchScore = useMemo(() => {
    if (!showMatchColumn || filteredApps.length === 0) return null;
    const valid = filteredApps
      .map((a) => a._match?.score)
      .filter((s) => typeof s === "number");
    if (valid.length === 0) return null;
    return Math.round(valid.reduce((acc, s) => acc + s, 0) / valid.length);
  }, [filteredApps, showMatchColumn]);

  const selectedIndex = filteredApps.findIndex((a) => a.id === paramAppId);
  const selectedApp =
    !paramRoleOpen && paramAppId
      ? selectedIndex >= 0
        ? filteredApps[selectedIndex]
        : jobApps.find((a) => a.id === paramAppId) || null
      : null;

  const markAsViewed = async (appId) => {
    const target = applications.find((a) => a.id === appId);
    const colName = target?._collection || "applications";
    try {
      await updateDoc(doc(db, colName, appId), {
        applicationViewedAt: serverTimestamp(),
      });
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, applicationViewedAt: new Date() } : a,
        ),
      );
    } catch (e) {
      console.error("markAsViewed error:", e);
    }
  };

  const updateStatus = async (appId, status) => {
    if (!canManageApplicants(companyRole)) {
      alert("Viewers cannot change applicant status.");
      return;
    }
    const target = applications.find((a) => a.id === appId);
    const colName = target?._collection || "applications";
    setUpdatingStatus(true);
    try {
      const timestampMap = {
        Shortlisted: "shortlistedAt",
        Interview: "interviewAt",
        Hired: "hiredAt",
        Rejected: "rejectedAt",
      };
      const tsField = timestampMap[status] || null;
      const payload = {
        status,
        statusUpdatedAt: serverTimestamp(),
        applicationViewedAt: serverTimestamp(),
      };
      if (tsField) payload[tsField] = serverTimestamp();

      await updateDoc(doc(db, colName, appId), payload);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
              ...a,
              status,
              applicationViewedAt: a.applicationViewedAt || new Date(),
              ...(tsField ? { [tsField]: new Date() } : {}),
            }
            : a,
        ),
      );
    } catch (e) {
      console.error("Status update error:", e);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const saveNote = async (appId, text) => {
    const target = applications.find((a) => a.id === appId);
    const colName = target?._collection || "applications";
    const newNote = {
      text,
      author: employerName,
      createdAt: new Date().toISOString(),
    };
    try {
      await updateDoc(doc(db, colName, appId), {
        notes: arrayUnion(newNote),
      });
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, notes: [...(a.notes || []), newNote] } : a,
        ),
      );
    } catch (e) {
      console.error("Save note error:", e);
    }
  };

  const exportCsv = () => {
    const headers = [
      "Name",
      "Email",
      "Phone",
      "City",
      "Experience",
      "Match %",
      "Status",
    ];
    const rows = filteredApps.map((a) => {
      const p = a.profile || {};
      const nestedExp =
        p.experience && !Array.isArray(p.experience) && typeof p.experience === "object"
          ? p.experience
          : {};
      const city =
        [asText(p.city), asText(p.country)].filter(Boolean).join(", ") ||
        asText(a.applicantLocation);
      const exp =
        asText(p.experienceYears ?? nestedExp.experienceYears ?? a.experienceYears);
      return [
        `"${asText(a.applicantName || p.name || p.fullName)}"`,
        `"${asText(a.applicantEmail || p.email)}"`,
        `"${asText(a.applicantPhone || p.phone)}"`,
        `"${city}"`,
        `"${exp}"`,
        `"${a._match?.score ?? ""}"`,
        `"${a.status || "Applied"}"`,
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `applicants-${activeJobId || "export"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (filteredApps.length === 0) return;

      if (e.key.toLowerCase() === "j") {
        const nextIdx = Math.min(filteredApps.length - 1, selectedIndex + 1);
        updateUrlParams({ a: filteredApps[nextIdx].id, panel: null, role: null });
      } else if (e.key.toLowerCase() === "k") {
        const prevIdx = Math.max(
          0,
          selectedIndex <= 0 ? 0 : selectedIndex - 1,
        );
        updateUrlParams({ a: filteredApps[prevIdx].id, panel: null, role: null });
      } else if (e.key.toLowerCase() === "s" && selectedApp) {
        updateStatus(selectedApp.id, "Shortlisted");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filteredApps, selectedIndex, selectedApp]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <EmployerSidebar />
      <DashboardNavbar />
      <main className={`${pad} pt-14 pb-16 min-h-screen bg-[#FCFCFA]`}>
        <div className="w-full px-4 sm:px-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h1 className="text-2xl font-black text-black tracking-tight">
                Applicants
              </h1>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Review candidates, compare matches, and move applicants through your pipeline.
              </p>
            </div>
            <div className="text-[11px] font-medium text-neutral-400 hidden lg:block">
              Shortcuts:{" "}
              <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">
                J
              </kbd>{" "}
              /{" "}
              <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">
                K
              </kbd>{" "}
              navigate ·{" "}
              <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">
                S
              </kbd>{" "}
              shortlist
            </div>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <JobSwitcher
                  jobs={jobOptions}
                  activeJobId={activeJobId}
                  countsMap={countsMap}
                  onSelect={(id) =>
                    updateUrlParams({
                      jobId: id,
                      tab: "All",
                      a: null,
                      panel: null,
                      role: null,
                    })
                  }
                />

                {activeJob && (
                  <button
                    type="button"
                    onClick={() =>
                      updateUrlParams({ role: "1", a: null, panel: null })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 bg-white border border-[#ECECE7] px-3.5 py-2 rounded-xl hover:text-black hover:border-neutral-300 shadow-2xs"
                  >
                    <Info size={13} /> Role Details
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
                {[
                  { label: "Total", value: stats.total, accent: "#000000" },
                  { label: "New", value: stats.newCount, accent: "#3B82F6" },
                  {
                    label: "Shortlisted",
                    value: stats.shortlisted,
                    accent: "#000000",
                  },
                  {
                    label: "Interview",
                    value: stats.interview,
                    accent: "#000000",
                  },
                  { label: "Hired", value: stats.hired, accent: "#059669" },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="bg-white rounded-xl border border-[#ECECE7] px-4 py-3 shadow-2xs"
                  >
                    <p className="text-[11px] font-semibold text-neutral-500">
                      {card.label}
                    </p>
                    <p
                      className="text-xl font-black mt-0.5"
                      style={{ color: card.accent }}
                    >
                      {loading ? "—" : card.value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-t-2xl border border-b-0 border-[#ECECE7] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                  {TABS.map((t) => {
                    const countMap = {
                      All: stats.total,
                      New: stats.newCount,
                      Shortlisted: stats.shortlisted,
                      Interview: stats.interview,
                      Hired: stats.hired,
                      Rejected: stats.rejected,
                    };
                    const active = paramTab === t;
                    return (
                      <button
                        key={t}
                        onClick={() =>
                          updateUrlParams({
                            tab: t,
                            a: null,
                            panel: null,
                            role: null,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors whitespace-nowrap ${active
                          ? "bg-black text-white"
                          : "text-neutral-600 hover:bg-neutral-100"
                          }`}
                      >
                        <span>{t}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full ${active
                            ? "bg-white/20 text-white"
                            : "bg-neutral-100 text-neutral-500"
                            }`}
                        >
                          {countMap[t]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-60">
                    <Search
                      size={13}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, skill, city..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs font-medium rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
                    />
                  </div>
                  <button
                    onClick={exportCsv}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border border-[#ECECE7] text-neutral-700 hover:bg-[#FCFCFA] shrink-0"
                  >
                    <Download size={13} /> Export
                  </button>
                </div>
              </div>
              <div className="bg-white rounded-b-2xl border border-[#ECECE7] overflow-hidden shadow-2xs">
                {loading ? (
                  <div className="flex items-center justify-center py-20">
                    <div className="w-7 h-7 border-[3px] border-neutral-200 border-t-[#3B82F6] rounded-full animate-spin" />
                  </div>
                ) : jobApps.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                    <Users size={34} className="text-neutral-300 mb-3" />
                    <p className="text-sm font-black text-black">
                      No applicants yet
                    </p>
                    <p className="text-xs font-medium text-neutral-400 mt-1 max-w-xs">
                      {activeJob
                        ? `Nobody has applied to "${asText(activeJob.title) || "this job"}" yet.`
                        : "You have not posted any job yet."}
                    </p>
                  </div>
                ) : filteredApps.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                    <Users size={34} className="text-neutral-300 mb-3" />
                    <p className="text-sm font-black text-black">
                      No applicants in "{paramTab}"
                    </p>
                    <p className="text-xs font-medium text-neutral-400 mt-1">
                      Try switching tabs or clearing your search filter.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#ECECE7] bg-[#FCFCFA] text-[10px] font-black text-neutral-400 uppercase tracking-wider">
                          <th className="py-2.5 pl-3 pr-1 w-8"></th>
                          <th className="py-2.5 px-3">Applicant</th>
                          {isSkilledRole ? (
                            <>
                              <th className="py-2.5 px-3">Worker Type</th>
                              <th className="py-2.5 px-3">Experience</th>
                              <th className="py-2.5 px-3">Documents</th>
                              <th className="py-2.5 px-3">City</th>
                              <th className="py-2.5 px-3">Call</th>
                            </>
                          ) : (
                            <>
                              {showMatchColumn && (
                                <th className="py-2.5 px-3">Match</th>
                              )}
                              <th className="py-2.5 px-3">Experience</th>
                              <th className="py-2.5 px-3">City</th>
                              <th className="py-2.5 px-3">Applied</th>
                              <th className="py-2.5 px-3">Status</th>
                            </>
                          )}
                          <th className="py-2.5 px-3 pr-4 text-right">Profile</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECECE7]">
                        {filteredApps.map((app) => {
                          const isExpanded = expandedRowId === app.id;
                          const isNew =
                            !app.applicationViewedAt && app.status !== "Rejected";
                          const pill =
                            STATUS_PILLS[app.status] || STATUS_PILLS.Applied;
                          const isSelected = selectedApp?.id === app.id;

                          return (
                            <FragmentRow
                              key={app.id}
                              app={app}
                              isSkilledRole={isSkilledRole}
                              showMatchColumn={showMatchColumn}
                              isExpanded={isExpanded}
                              isNew={isNew}
                              pill={pill}
                              isSelected={isSelected}
                              canManage={canManageApplicants(companyRole)}
                              updatingStatus={updatingStatus}
                              onToggleExpand={() =>
                                setExpandedRowId(isExpanded ? null : app.id)
                              }
                              onOpenDrawer={() =>
                                updateUrlParams({
                                  a: app.id,
                                  panel: null,
                                  role: null,
                                })
                              }
                              onUpdateStatus={updateStatus}
                            />
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            <HiringCalendarPanel
              jobs={jobOptions}
              applications={applications}
              activeJobId={activeJobId}
              activeJobStats={stats}
              avgMatchScore={avgMatchScore}
              onSelectJob={(id) =>
                updateUrlParams({
                  jobId: id,
                  tab: "All",
                  a: null,
                  panel: null,
                  role: null,
                })
              }
            />
          </div>
        </div>
      </main>
      <JobDetailsDrawer
        open={paramRoleOpen && !selectedApp}
        job={activeJob}
        applicantCount={jobApps.length}
        onClose={() => updateUrlParams({ role: null })}
      />
      <ApplicantDrawer
        app={selectedApp}
        matchInfo={selectedApp ? computeMatch(activeJob, selectedApp) : null}
        canManage={canManageApplicants(companyRole)}
        updatingStatus={updatingStatus}
        onClose={() => updateUrlParams({ a: null, panel: null })}
        onNavigate={(dir) => {
          const nextIdx = selectedIndex + dir;
          if (nextIdx >= 0 && nextIdx < filteredApps.length) {
            updateUrlParams({
              a: filteredApps[nextIdx].id,
              panel: null,
              role: null,
            });
          }
        }}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredApps.length - 1}
        onUpdateStatus={updateStatus}
        onSaveNote={saveNote}
        onMarkViewed={markAsViewed}
        activePanel={paramPanel}
        onSetPanel={(p) => updateUrlParams({ panel: p })}
      />
    </>
  );
}

function FragmentRow({
  app,
  isSkilledRole,
  showMatchColumn,
  isExpanded,
  isNew,
  pill,
  isSelected,
  canManage,
  updatingStatus,
  onToggleExpand,
  onOpenDrawer,
  onUpdateStatus,
}) {
  const p = app.profile || {};
  const nestedExp =
    p.experience && !Array.isArray(p.experience) && typeof p.experience === "object"
      ? p.experience
      : {};

  const photo = asText(p.photoURL || app.applicantPhotoURL);
  const displayName =
    asText(app.applicantName || p.name || p.fullName) || "Applicant";
  const headline = asText(
    p.headline ||
    p.title ||
    nestedExp.currentRole ||
    nestedExp.targetRole ||
    nestedExp.freelancerRole ||
    app.headline ||
    app.lastJobTitle ||
    app.workerType,
  );
  const expYears =
    p.experienceYears ?? nestedExp.experienceYears ?? app.experienceYears ?? "";
  const city =
    [asText(p.city), asText(p.country)].filter(Boolean).join(", ") ||
    asText(app.applicantLocation) ||
    "—";
  const phone = asText(app.applicantPhone || p.phone);
  const email = asText(app.applicantEmail || p.email);
  const coverNote = asText(app.coverNote || app.coverLetter || app.note);

  const colCount = isSkilledRole ? 8 : showMatchColumn ? 8 : 7;

  return (
    <>
      <tr
        onClick={onOpenDrawer}
        className={`cursor-pointer transition-colors ${isSelected ? "bg-blue-50/40" : "hover:bg-[#FCFCFA]"
          }`}
      >
        <td
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand();
          }}
          className="py-3 pl-3 pr-1"
        >
          <button
            type="button"
            className="p-1 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-black"
            title="Quick peek"
          >
            {isExpanded ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronRight size={14} />
            )}
          </button>
        </td>

        <td className="py-3 px-3">
          <div className="flex items-center gap-2.5">
            {photo ? (
              <img
                src={photo}
                alt=""
                className="w-8 h-8 rounded-full object-cover border border-[#ECECE7] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center text-xs font-black shrink-0">
                {displayName[0]?.toUpperCase() || "?"}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-black truncate">
                  {displayName}
                </span>
                {isNew && (
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-[#3B82F6] text-white tracking-wider shrink-0">
                    NEW
                  </span>
                )}
              </div>
              {headline && (
                <p className="text-[11px] font-medium text-neutral-400 truncate max-w-[190px]">
                  {headline}
                </p>
              )}
            </div>
          </div>
        </td>

        {isSkilledRole ? (
          <>
            <td className="py-3 px-3 text-xs font-bold text-neutral-800">
              {asText(app.workerType || app.lastJobTitle) || "—"}
            </td>
            <td className="py-3 px-3 text-xs font-bold text-neutral-800">
              {expYears !== "" ? `${asText(expYears)} yrs` : "—"}
            </td>
            <td className="py-3 px-3">
              {app.documentsVerified || app.resumeURL ? (
                <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700">
                  <Check size={13} /> Verified
                </span>
              ) : (
                <span className="text-xs font-medium text-neutral-400">
                  Pending
                </span>
              )}
            </td>
            <td className="py-3 px-3 text-xs font-bold text-neutral-700">
              {city}
            </td>
            <td onClick={(e) => e.stopPropagation()} className="py-3 px-3">
              {phone ? (
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg bg-black text-white hover:bg-neutral-800"
                >
                  <Phone size={11} /> Call
                </a>
              ) : (
                <span className="text-xs text-neutral-400">—</span>
              )}
            </td>
          </>
        ) : (
          <>
            {showMatchColumn && (
              <td className="py-3 px-3">
                {app._match?.score !== null ? (
                  <span
                    className={`text-xs font-black px-2 py-0.5 rounded-md ${app._match.score >= 75
                      ? "bg-emerald-50 text-emerald-700"
                      : app._match.score >= 40
                        ? "bg-amber-50 text-amber-700"
                        : "bg-neutral-100 text-neutral-600"
                      }`}
                  >
                    {app._match.score}%
                  </span>
                ) : (
                  <span className="text-xs text-neutral-400">—</span>
                )}
              </td>
            )}

            <td className="py-3 px-3 text-xs font-bold text-neutral-800">
              {expYears !== "" ? `${asText(expYears)}y` : "—"}
            </td>

            <td className="py-3 px-3 text-xs font-bold text-neutral-700">
              {city}
            </td>

            <td className="py-3 px-3 text-xs font-medium text-neutral-400">
              {timeAgo(app.appliedAt)}
            </td>

            <td className="py-3 px-3">
              <span
                className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full inline-block"
                style={{
                  backgroundColor: pill.bg,
                  color: pill.text,
                  border: `1px solid ${pill.border}`,
                }}
              >
                {app.status || "Applied"}
              </span>
            </td>
          </>
        )}

        <td
          onClick={(e) => {
            e.stopPropagation();
            onOpenDrawer();
          }}
          className="py-3 px-3 pr-4 text-right"
        >
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#ECECE7] bg-white text-black hover:border-neutral-300 hover:bg-[#FCFCFA] whitespace-nowrap"
          >
            <Eye size={12} /> View profile
          </button>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-[#FCFCFA]">
          <td colSpan={colCount} className="px-5 py-3.5 border-b border-[#ECECE7]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-2 min-w-0">
                {app._match?.checks?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {app._match.checks.map((c, i) => (
                      <span
                        key={i}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${c.matched
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-rose-50 text-rose-600 border-rose-200"
                          }`}
                      >
                        {c.matched ? <Check size={10} /> : <X size={10} />}
                        {c.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-neutral-600">
                  {phone && (
                    <span>
                      Phone: <strong className="text-black">{phone}</strong>
                    </span>
                  )}
                  {email && (
                    <span>
                      Email: <strong className="text-black">{email}</strong>
                    </span>
                  )}
                  <span>
                    Applied:{" "}
                    <strong className="text-black">{timeAgo(app.appliedAt)}</strong>
                  </span>
                  {app.resumeURL && (
                    <a
                      href={app.resumeURL}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 font-bold text-[#3B82F6] hover:underline"
                    >
                      Resume ↗
                    </a>
                  )}
                </div>

                {coverNote && (
                  <p className="text-xs font-medium text-neutral-500 line-clamp-2 max-w-2xl">
                    "{coverNote}"
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateStatus(app.id, "Rejected")}
                  disabled={
                    !canManage || updatingStatus || app.status === "Rejected"
                  }
                  className="text-xs font-black px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(app.id, "Shortlisted")}
                  disabled={
                    !canManage || updatingStatus || app.status === "Shortlisted"
                  }
                  className="text-xs font-black px-3.5 py-1.5 rounded-lg bg-[#3B82F6] text-white hover:bg-blue-600 disabled:opacity-50"
                >
                  {app.status === "Shortlisted" ? "Shortlisted ✓" : "Shortlist"}
                </button>
                <button
                  type="button"
                  onClick={onOpenDrawer}
                  className="text-xs font-bold px-2.5 py-1.5 text-neutral-700 hover:text-black"
                >
                  View full profile →
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function EmployerApplicantsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
          <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ApplicantsContent />
    </Suspense>
  );
}