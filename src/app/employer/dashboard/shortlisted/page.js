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
import {
  Search,
  Download,
  Check,
  Info,
  Eye,
  Star,
  Calendar,
  Award,
  Clock,
  FileCheck2,
  MessageCircle,
  ArrowRight,
  XCircle,
} from "lucide-react";

const PIPELINE_TABS = ["All", "Shortlisted", "Interview", "Hired", "Rejected"];

const STATUS_PILLS = {
  Shortlisted: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  Interview: { bg: "#fefce8", text: "#854d0e", border: "#fef08a" },
  Interviewing: { bg: "#fefce8", text: "#854d0e", border: "#fef08a" },
  Hired: { bg: "#ecfdf5", text: "#065f46", border: "#a7f3d0" },
  Rejected: { bg: "#fef2f2", text: "#991b1b", border: "#fecaca" },
};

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

function normalizeStatus(status) {
  if (status === "Interviewing") return "Interview";
  return status || "Shortlisted";
}

function getTitle(app) {
  return asText(app.type === "project" ? app.projectTitle : app.jobTitle);
}

function getRefId(app) {
  return app.type === "project" ? app.projectId : app.jobId;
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

function formatDate(val) {
  if (!val) return "";
  const d = val?.toDate ? val.toDate() : new Date(val);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

function ShortlistedContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pad = useSidebarPad();

  const paramJobId =
    searchParams.get("jobId") || searchParams.get("projectId") || "";
  const paramTab = searchParams.get("tab") || "All";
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
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [stageModal, setStageModal] = useState(null);
  const [stageNote, setStageNote] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [offerRoleTitle, setOfferRoleTitle] = useState("");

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
        const pipelineStatuses = [
          "Shortlisted",
          "Interview",
          "Interviewing",
          "Hired",
          "Rejected",
        ];

        const [appsSnap, projAppsSnap, jobsSnap, projectsSnap] =
          await Promise.all([
            getDocs(
              query(
                collection(db, "applications"),
                where("employerUid", "==", companyId),
                where("status", "in", pipelineStatuses),
              ),
            ),
            getDocs(
              query(
                collection(db, "projectApplications"),
                where("employerUid", "==", companyId),
                where("status", "in", pipelineStatuses),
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
            status: normalizeStatus(d.data().status),
          })),
          ...projAppsSnap.docs.map((d) => ({
            id: d.id,
            type: "project",
            _collection: "projectApplications",
            ...d.data(),
            status: normalizeStatus(d.data().status),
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

        if (!searchParams.get("jobId") && !searchParams.get("projectId")) {
          const firstRef = mergedApps[0]
            ? getRefId(mergedApps[0])
            : Object.keys(jMap)[0] || "";
          if (firstRef) {
            updateUrlParams({ jobId: firstRef });
          }
        }
      } catch (err) {
        console.error("Shortlisted fetch error:", err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const { jobOptions, countsMap } = useMemo(() => {
    const map = new Map();
    const counts = {};

    applications.forEach((a) => {
      const refId = getRefId(a);
      if (!refId) return;
      counts[refId] = (counts[refId] || 0) + 1;
      if (!map.has(refId)) {
        map.set(
          refId,
          jobsMap[refId] || {
            id: refId,
            title: getTitle(a) || "Untitled Role",
            type: a.type || "job",
            status: "Open",
          },
        );
      }
    });

    Object.values(jobsMap).forEach((j) => {
      if (!map.has(j.id)) {
        map.set(j.id, j);
        counts[j.id] = 0;
      }
    });

    return { jobOptions: Array.from(map.values()), countsMap: counts };
  }, [jobsMap, applications]);

  const activeJobId = paramJobId || jobOptions[0]?.id || "";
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
    const shortlisted = jobApps.filter((a) => a.status === "Shortlisted").length;
    const interview = jobApps.filter((a) => a.status === "Interview").length;
    const hired = jobApps.filter((a) => a.status === "Hired").length;
    const rejected = jobApps.filter((a) => a.status === "Rejected").length;
    const activeTotal = shortlisted + interview + hired;
    const hireRate =
      activeTotal > 0 ? Math.round((hired / activeTotal) * 100) : 0;

    return {
      total: jobApps.length,
      shortlisted,
      interview,
      hired,
      rejected,
      hireRate,
    };
  }, [jobApps]);

  const filteredApps = useMemo(() => {
    let list = [...jobApps];

    if (paramTab !== "All") {
      list = list.filter((a) => normalizeStatus(a.status) === paramTab);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((a) => {
        const p = a.profile || {};
        const nestedExp =
          p.experience &&
            !Array.isArray(p.experience) &&
            typeof p.experience === "object"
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

    const stageWeight = {
      Hired: 4,
      Interview: 3,
      Shortlisted: 2,
      Rejected: 1,
    };

    return list
      .map((app) => ({
        ...app,
        _match: computeMatch(activeJob, app),
      }))
      .sort((a, b) => {
        const wA = stageWeight[normalizeStatus(a.status)] || 0;
        const wB = stageWeight[normalizeStatus(b.status)] || 0;
        if (wB !== wA) return wB - wA;
        const scoreA = a._match.score ?? -1;
        const scoreB = b._match.score ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        const dateA = a.appliedAt?.toDate
          ? a.appliedAt.toDate()
          : new Date(a.appliedAt || 0);
        const dateB = b.appliedAt?.toDate
          ? b.appliedAt.toDate()
          : new Date(b.appliedAt || 0);
        return dateB - dateA;
      });
  }, [jobApps, paramTab, searchQuery, activeJob]);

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

  const updateStatus = async (appId, rawStatus, extraMeta = {}) => {
    if (!canManageApplicants(companyRole)) {
      alert("Viewers cannot change candidate status.");
      return;
    }
    const status = normalizeStatus(rawStatus);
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

      const hiringRecord = {
        ...(target?.hiringRecord || {}),
        currentStage: status,
        updatedBy: employerName,
        updatedAt: new Date().toISOString(),
        ...(status === "Interview"
          ? {
            interviewScheduledFor:
              extraMeta.interviewDate ||
              target?.hiringRecord?.interviewScheduledFor ||
              "",
            interviewNotes:
              extraMeta.note || target?.hiringRecord?.interviewNotes || "",
          }
          : {}),
        ...(status === "Hired"
          ? {
            hiredRole:
              extraMeta.offerRoleTitle ||
              getTitle(target) ||
              "Hired Candidate",
            hiredBy: employerName,
            hiredDate: new Date().toISOString(),
            hiringNotes:
              extraMeta.note || target?.hiringRecord?.hiringNotes || "",
          }
          : {}),
      };

      const payload = {
        status,
        statusUpdatedAt: serverTimestamp(),
        hiringRecord,
      };
      if (tsField) payload[tsField] = serverTimestamp();

      const noteEntry = extraMeta.note?.trim()
        ? {
          text:
            status === "Interview"
              ? `[Interview${extraMeta.interviewDate ? ` · ${extraMeta.interviewDate}` : ""}] ${extraMeta.note.trim()}`
              : status === "Hired"
                ? `[Hired${extraMeta.offerRoleTitle ? ` as ${extraMeta.offerRoleTitle}` : ""}] ${extraMeta.note.trim()}`
                : `[${status}] ${extraMeta.note.trim()}`,
          author: employerName,
          createdAt: new Date().toISOString(),
        }
        : null;

      if (noteEntry) {
        payload.notes = arrayUnion(noteEntry);
      }

      await updateDoc(doc(db, colName, appId), payload);

      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
              ...a,
              status,
              hiringRecord,
              ...(tsField ? { [tsField]: new Date() } : {}),
              ...(noteEntry
                ? { notes: [...(a.notes || []), noteEntry] }
                : {}),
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

  const openStageActionModal = (app, targetStatus) => {
    setStageModal({ app, targetStatus });
    setStageNote("");
    setInterviewDate(app?.hiringRecord?.interviewScheduledFor || "");
    setOfferRoleTitle(getTitle(app) || "");
  };

  const confirmStageModal = async (e) => {
    e.preventDefault();
    if (!stageModal) return;
    await updateStatus(stageModal.app.id, stageModal.targetStatus, {
      note: stageNote,
      interviewDate,
      offerRoleTitle,
    });
    setStageModal(null);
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
      "Stage",
      "Interview Date",
      "Hired Date",
      "Match %",
    ];
    const rows = filteredApps.map((a) => {
      const p = a.profile || {};
      const city =
        [asText(p.city), asText(p.country)].filter(Boolean).join(", ") ||
        asText(a.applicantLocation);
      return [
        `"${asText(a.applicantName || p.name || p.fullName)}"`,
        `"${asText(a.applicantEmail || p.email)}"`,
        `"${asText(a.applicantPhone || p.phone)}"`,
        `"${city}"`,
        `"${normalizeStatus(a.status)}"`,
        `"${asText(a.hiringRecord?.interviewScheduledFor)}"`,
        `"${formatDate(a.hiredAt)}"`,
        `"${a._match?.score ?? ""}"`,
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `shortlisted-pipeline-${activeJobId || "export"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-black tracking-tight">
                  Shortlisted & Hiring Pipeline
                </h1>
              </div>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Schedule interviews, finalize hires, and maintain permanent hiring records in each candidate&apos;s file.
              </p>
            </div>
          </div>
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
              { label: "In Pipeline", value: stats.total, accent: "#000000" },
              {
                label: "Shortlisted",
                value: stats.shortlisted,
                accent: "#3B82F6",
              },
              {
                label: "In Interview",
                value: stats.interview,
                accent: "#B45309",
              },
              { label: "Hired", value: stats.hired, accent: "#059669" },
              {
                label: "Hire Rate",
                value: `${stats.hireRate}%`,
                accent: "#000000",
              },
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
              {PIPELINE_TABS.map((t) => {
                const countMap = {
                  All: stats.total,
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
                  placeholder="Search shortlisted candidates..."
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
          <div className="bg-white rounded-b-2xl border border-[#ECECE7] p-4 shadow-2xs">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-7 h-7 border-[3px] border-neutral-200 border-t-[#3B82F6] rounded-full animate-spin" />
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <Star size={34} className="text-neutral-300 mb-3" />
                <p className="text-sm font-black text-black">
                  No candidates in "{paramTab}"
                </p>
                <p className="text-xs font-medium text-neutral-400 mt-1">
                  Shortlist applicants from the Applicants page to move them into interviews and hiring.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredApps.map((app) => (
                  <CandidatePipelineCard
                    key={app.id}
                    app={app}
                    showMatchColumn={showMatchColumn}
                    isSelected={selectedApp?.id === app.id}
                    canManage={canManageApplicants(companyRole)}
                    updatingStatus={updatingStatus}
                    onOpenFile={() =>
                      updateUrlParams({ a: app.id, panel: null, role: null })
                    }
                    onOpenFullProfile={() =>
                      updateUrlParams({
                        a: app.id,
                        panel: "profile",
                        role: null,
                      })
                    }
                    onQuickStage={(targetStatus) =>
                      openStageActionModal(app, targetStatus)
                    }
                    onDirectReject={() => updateStatus(app.id, "Rejected")}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      {stageModal && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/30 backdrop-blur-xs"
          onClick={() => setStageModal(null)}
        >
          <form
            onSubmit={confirmStageModal}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#ECECE7] w-full max-w-md p-5 shadow-xl space-y-4"
          >
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#3B82F6]">
                {stageModal.targetStatus === "Interview"
                  ? "Schedule Interview"
                  : stageModal.targetStatus === "Hired"
                    ? "Finalize Hire & Record in File"
                    : "Update Pipeline Stage"}
              </p>
              <h3 className="text-lg font-black text-black mt-0.5">
                {asText(
                  stageModal.app.applicantName ||
                  stageModal.app.profile?.name ||
                  "Candidate",
                )}
              </h3>
              <p className="text-xs font-medium text-neutral-500">
                {getTitle(stageModal.app)}
              </p>
            </div>

            {stageModal.targetStatus === "Interview" && (
              <div>
                <label className="block text-[11px] font-black text-neutral-700 mb-1">
                  Interview Date & Time (saved to candidate file)
                </label>
                <input
                  type="text"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  placeholder="e.g. 15 Dec 2026, 3:00 PM IST / Google Meet"
                  className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}

            {stageModal.targetStatus === "Hired" && (
              <div>
                <label className="block text-[11px] font-black text-neutral-700 mb-1">
                  Hired Role / Designation
                </label>
                <input
                  type="text"
                  value={offerRoleTitle}
                  onChange={(e) => setOfferRoleTitle(e.target.value)}
                  placeholder="Role title recorded on candidate file"
                  className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-black text-neutral-700 mb-1">
                {stageModal.targetStatus === "Interview"
                  ? "Interview Instructions / Panel Notes"
                  : "Hiring Record Note (saved permanently in candidate file)"}
              </label>
              <textarea
                rows={3}
                value={stageNote}
                onChange={(e) => setStageNote(e.target.value)}
                placeholder={
                  stageModal.targetStatus === "Interview"
                    ? "Round details, interviewer name, or link..."
                    : "Salary/package agreed, start date, or final feedback..."
                }
                className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStageModal(null)}
                className="text-xs font-bold px-3.5 py-2 rounded-xl border border-[#ECECE7] text-neutral-600 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingStatus}
                className={`text-xs font-black px-4 py-2 rounded-xl text-white ${stageModal.targetStatus === "Hired"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-[#3B82F6] hover:bg-blue-600"
                  }`}
              >
                {stageModal.targetStatus === "Interview"
                  ? "Move to Interview"
                  : stageModal.targetStatus === "Hired"
                    ? "Confirm Hire & Save Record"
                    : "Save Stage"}
              </button>
            </div>
          </form>
        </div>
      )}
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
        onUpdateStatus={(id, st) => {
          if (st === "Interview" || st === "Hired") {
            const target = applications.find((item) => item.id === id);
            if (target) {
              openStageActionModal(target, st);
              return;
            }
          }
          updateStatus(id, st);
        }}
        onSaveNote={saveNote}
        onMarkViewed={markAsViewed}
        activePanel={paramPanel}
        onSetPanel={(p) => updateUrlParams({ panel: p })}
      />
    </>
  );
}

function CandidatePipelineCard({
  app,
  showMatchColumn,
  isSelected,
  canManage,
  updatingStatus,
  onOpenFile,
  onOpenFullProfile,
  onQuickStage,
  onDirectReject,
}) {
  const p = app.profile || {};
  const nestedExp =
    p.experience &&
      !Array.isArray(p.experience) &&
      typeof p.experience === "object"
      ? p.experience
      : {};

  const status = normalizeStatus(app.status);
  const pill = STATUS_PILLS[status] || STATUS_PILLS.Shortlisted;
  const photo = asText(p.photoURL || app.applicantPhotoURL);
  const displayName =
    asText(app.applicantName || p.name || p.fullName) || "Candidate";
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
  const city =
    [asText(p.city), asText(p.country)].filter(Boolean).join(", ") ||
    asText(app.applicantLocation);
  const phone = asText(app.applicantPhone || p.phone);
  const whatsappNumber = phone.replace(/\D/g, "");

  const stages = ["Shortlisted", "Interview", "Hired"];
  const currentIdx = stages.indexOf(status);
  const isRejected = status === "Rejected";

  return (
    <div
      onClick={onOpenFile}
      className={`rounded-2xl border p-4 transition-all cursor-pointer ${isSelected
        ? "border-[#3B82F6] bg-blue-50/25"
        : status === "Hired"
          ? "border-emerald-200 bg-emerald-50/20 hover:border-emerald-300"
          : isRejected
            ? "border-rose-200 bg-rose-50/20"
            : "border-[#ECECE7] bg-[#FCFCFA] hover:bg-white hover:border-neutral-300"
        }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {photo ? (
            <img
              src={photo}
              alt=""
              className="w-11 h-11 rounded-xl object-cover border border-[#ECECE7] shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center text-sm font-black shrink-0">
              {displayName[0]?.toUpperCase() || "?"}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black text-black truncate">
                {displayName}
              </h3>
              <span
                className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: pill.bg,
                  color: pill.text,
                  border: `1px solid ${pill.border}`,
                }}
              >
                {status}
              </span>
              {showMatchColumn && app._match?.score !== null && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-white border border-[#ECECE7] text-neutral-700">
                  {app._match.score}% Match
                </span>
              )}
            </div>

            <p className="text-xs font-medium text-neutral-500 truncate mt-0.5">
              {[headline, city, `Applied ${timeAgo(app.appliedAt)}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-[#ECECE7] shrink-0"
        >
          {stages.map((st, idx) => {
            const completed = !isRejected && idx <= currentIdx;
            const current = !isRejected && idx === currentIdx;
            return (
              <div key={st} className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canManage || updatingStatus}
                  onClick={() => {
                    if (st === "Interview" || st === "Hired") {
                      onQuickStage(st);
                    }
                  }}
                  className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg transition-colors ${current
                    ? st === "Hired"
                      ? "bg-emerald-600 text-white"
                      : "bg-black text-white"
                    : completed
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-neutral-400 hover:text-black"
                    }`}
                >
                  {completed && <Check size={11} strokeWidth={3} />}
                  {st}
                </button>
                {idx < stages.length - 1 && (
                  <ArrowRight size={12} className="text-neutral-300" />
                )}
              </div>
            );
          })}
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 flex-wrap shrink-0"
        >
          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
            >
              <MessageCircle size={12} /> WhatsApp
            </a>
          )}

          <button
            type="button"
            onClick={onOpenFullProfile}
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#ECECE7] bg-white text-black hover:border-neutral-300"
          >
            <Eye size={12} /> Candidate File
          </button>

          {status === "Shortlisted" && canManage && (
            <button
              type="button"
              onClick={() => onQuickStage("Interview")}
              className="inline-flex items-center gap-1 text-[11px] font-black px-3 py-1.5 rounded-lg bg-[#3B82F6] text-white hover:bg-blue-600"
            >
              <Calendar size={12} /> Schedule Interview
            </button>
          )}

          {status === "Interview" && canManage && (
            <button
              type="button"
              onClick={() => onQuickStage("Hired")}
              className="inline-flex items-center gap-1 text-[11px] font-black px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Award size={12} /> Hire Candidate
            </button>
          )}

          {status !== "Rejected" && status !== "Hired" && canManage && (
            <button
              type="button"
              onClick={onDirectReject}
              title="Reject candidate"
              className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
            >
              <XCircle size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#ECECE7] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-neutral-600">
        <span className="inline-flex items-center gap-1 font-black text-neutral-400 uppercase tracking-wider text-[10px]">
          <FileCheck2 size={12} className="text-neutral-500" /> File Trail:
        </span>

        {app.shortlistedAt && (
          <span className="inline-flex items-center gap-1">
            <Clock size={11} className="text-blue-500" />
            Shortlisted{" "}
            <strong className="text-black">{formatDate(app.shortlistedAt)}</strong>
          </span>
        )}

        {(app.interviewAt || app.hiringRecord?.interviewScheduledFor) && (
          <span className="inline-flex items-center gap-1">
            <Calendar size={11} className="text-amber-600" />
            Interview:{" "}
            <strong className="text-black">
              {asText(app.hiringRecord?.interviewScheduledFor) ||
                formatDate(app.interviewAt)}
            </strong>
          </span>
        )}

        {status === "Hired" && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 font-black">
            <Award size={11} />
            Hired
            {app.hiringRecord?.hiredRole
              ? ` as ${asText(app.hiringRecord.hiredRole)}`
              : ""}
            {app.hiredAt ? ` on ${formatDate(app.hiredAt)}` : ""}
          </span>
        )}

        {app.hiringRecord?.hiringNotes && (
          <span className="text-neutral-500 truncate max-w-md">
            Note: &ldquo;{asText(app.hiringRecord.hiringNotes)}&rdquo;
          </span>
        )}
      </div>
    </div>
  );
}

export default function EmployerShortlistedPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
          <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ShortlistedContent />
    </Suspense>
  );
}