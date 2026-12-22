"use client";
import { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { canManageApplicants } from "@/lib/employerRoles";
import EmployerSidebar, { useSidebarPad } from "@/employerComponets/EmployerSidebar";
import DashboardNavbar from "@/employerComponets/DashboardNavbar";
import ApplicantDrawer from "@/employerComponets/ApplicantDrawer";
import JobDetailsDrawer from "@/employerComponets/JobDetailsDrawer";
import JobSwitcher from "@/employerComponets/JobSwitcher";
import HiringCalendarPanel from "@/employerComponets/HiringCalendarPanel";
import { Search, Download, ChevronDown, ChevronRight, Phone, Check, X, Info, Users, Eye } from "lucide-react";

const STATUS_PILLS = {
  Applied: { bg: "#f4f4f5", text: "#18181b", border: "#e4e4e7" },
  Shortlisted: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  Interview: { bg: "#fefce8", text: "#854d0e", border: "#fef08a" },
  Hired: { bg: "#ecfdf5", text: "#065f46", border: "#a7f3d0" },
  Rejected: { bg: "#fef2f2", text: "#991b1b", border: "#fecaca" },
};
const TABS = ["All", "New", "Shortlisted", "Interview", "Hired", "Rejected"];
const asText = (v) =>
  v == null ? "" : typeof v === "string" || typeof v === "number" ? String(v)
    : Array.isArray(v) ? v.map(asText).filter(Boolean).join(", ")
      : v.text || v.label || v.name || v.title || v.value || v.summary || v.description || "";
const toMs = (v) => { const t = v ? new Date(v?.toDate ? v.toDate() : v).getTime() : 0; return Number.isNaN(t) ? 0 : t; };
const timeAgo = (v) => {
  const ms = toMs(v); if (!ms) return "—";
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : Math.floor(h / 24) < 7 ? `${Math.floor(h / 24)}d ago` : new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const computeMatch = (job, app) => {
  const need = job?.skills || [];
  if (!need.length) return { score: null, checks: [] };
  const has = (app?.profile?.skills || app?.skills || []).map((s) => asText(s).toLowerCase()).filter(Boolean);
  const checks = need.map((s) => ({ label: asText(s), matched: has.includes(asText(s).toLowerCase()) }));
  return { score: Math.round((100 * checks.filter((c) => c.matched).length) / need.length), checks };
};
const Spinner = () => <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" /></div>;

function ApplicantsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pad = useSidebarPad();

  const paramJobId = searchParams.get("jobId") || searchParams.get("projectId") || "";
  const paramTab = TABS.includes(searchParams.get("tab")) ? searchParams.get("tab") : "All";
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
    Object.entries(updates).forEach(([k, v]) => (v == null || v === "" ? params.delete(k) : params.set(k, v)));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return router.replace("/employer/onboarding");
      try {
        const res = await api("/api/employer/applicants");
        if (!res?.employer) return router.replace("/employer/onboarding");
        setCompanyRole(res.employer.companyRole || "Owner");
        setEmployerName(`${res.employer.first_name || ""} ${res.employer.last_name || ""}`.trim() || "Hiring Team");
        setJobsMap(Object.fromEntries((res.jobs || []).map((j) => [j.id, j])));
        setApplications(res.applications || []);
        setChecking(false);
      } catch (err) {
        console.error("Applicants fetch error:", err);
        setChecking(false);
      } finally {
        setLoading(false);
      }
    });
  }, [router]);

  const { jobOptions, countsMap } = useMemo(() => {
    const map = new Map(Object.values(jobsMap).map((j) => [j.id, j]));
    const counts = {};
    Object.values(jobsMap).forEach((j) => (counts[j.id] = 0));
    applications.forEach((a) => {
      if (!a.jobId) return;
      counts[a.jobId] = (counts[a.jobId] || 0) + 1;
      if (!map.has(a.jobId)) map.set(a.jobId, { id: a.jobId, title: asText(a.jobTitle) || "Untitled Role", type: "job", status: "Open" });
    });
    return { jobOptions: Array.from(map.values()).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt)), countsMap: counts };
  }, [jobsMap, applications]);

  const activeJobId = paramJobId && (loading || jobOptions.some((j) => j.id === paramJobId))
    ? paramJobId
    : (jobOptions.find((j) => (countsMap[j.id] || 0) > 0)?.id || jobOptions[0]?.id || "");
  const activeJob = jobsMap[activeJobId] || jobOptions.find((j) => j.id === activeJobId) || null;
  const isSkilledRole = activeJob?.hiringTrack === "skilled" || activeJob?.type === "project";
  const showMatchColumn = !isSkilledRole && (activeJob?.skills?.length || 0) > 0;

  const jobApps = useMemo(() => applications.filter((a) => a.jobId === activeJobId), [applications, activeJobId]);
  const stats = useMemo(() => ({
    total: jobApps.length,
    newCount: jobApps.filter((a) => !a.applicationViewedAt && a.status !== "Rejected").length,
    shortlisted: jobApps.filter((a) => a.status === "Shortlisted").length,
    interview: jobApps.filter((a) => a.status === "Interview").length,
    hired: jobApps.filter((a) => a.status === "Hired").length,
    rejected: jobApps.filter((a) => a.status === "Rejected").length,
  }), [jobApps]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobApps
      .filter((a) => paramTab === "All" ? true : paramTab === "New" ? !a.applicationViewedAt && a.status !== "Rejected" : a.status === paramTab)
      .filter((a) => !q || `${asText(a.applicantName)} ${asText(a.applicantLocation)} ${asText(a.profile?.headline)} ${(a.profile?.skills || []).join(" ")}`.toLowerCase().includes(q))
      .map((app) => ({ ...app, _match: computeMatch(activeJob, app) }))
      .sort((a, b) => (b._match.score ?? -1) - (a._match.score ?? -1) || toMs(b.appliedAt) - toMs(a.appliedAt));
  }, [jobApps, paramTab, searchQuery, activeJob]);

  const avgMatchScore = useMemo(() => {
    const scores = filteredApps.map((a) => a._match?.score).filter((s) => typeof s === "number");
    return showMatchColumn && scores.length ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length) : null;
  }, [filteredApps, showMatchColumn]);

  const selectedIndex = filteredApps.findIndex((a) => a.id === paramAppId);
  const selectedApp = !paramRoleOpen && paramAppId ? (selectedIndex >= 0 ? filteredApps[selectedIndex] : jobApps.find((a) => a.id === paramAppId) || null) : null;

  const patchApp = async (appId, body, onSuccess) => {
    try {
      await api(`/api/employer/applications/${encodeURIComponent(appId)}`, { method: "PATCH", body: JSON.stringify(body) });
      setApplications((prev) => prev.map((a) => (a.id === appId ? onSuccess(a) : a)));
    } catch (e) {
      console.error("Application update error:", e);
    }
  };

  const markAsViewed = (appId) => patchApp(appId, { markViewed: true }, (a) => ({ ...a, applicationViewedAt: new Date().toISOString() }));

  const updateStatus = async (appId, status) => {
    if (!canManageApplicants(companyRole)) return alert("Viewers cannot change applicant status.");
    setUpdatingStatus(true);
    await patchApp(appId, { status }, (a) => ({ ...a, status, applicationViewedAt: a.applicationViewedAt || new Date().toISOString() }));
    setUpdatingStatus(false);
  };

  const saveNote = (appId, text) => {
    const newNote = { text, author: employerName, createdAt: new Date().toISOString() };
    return patchApp(appId, { note: newNote }, (a) => ({ ...a, notes: [...(a.notes || []), newNote] }));
  };

  const exportCsv = () => {
    const rows = filteredApps.map((a) => [a.applicantName, a.applicantEmail, a.applicantPhone, a.applicantLocation, a.profile?.experienceYears ?? "", a._match?.score ?? "", a.status || "Applied"].map((v) => `"${asText(v)}"`).join(","));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([["Name,Email,Phone,City,Experience,Match %,Status", ...rows].join("\n")], { type: "text/csv;charset=utf-8;" }));
    link.download = `applicants-${activeJobId || "export"}.csv`;
    link.click();
  };

  useEffect(() => {
    const onKey = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || !filteredApps.length) return;
      const k = e.key.toLowerCase();
      if (k === "j") updateUrlParams({ a: filteredApps[Math.min(filteredApps.length - 1, selectedIndex + 1)].id, panel: null, role: null });
      else if (k === "k") updateUrlParams({ a: filteredApps[Math.max(0, selectedIndex <= 0 ? 0 : selectedIndex - 1)].id, panel: null, role: null });
      else if (k === "s" && selectedApp) updateStatus(selectedApp.id, "Shortlisted");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filteredApps, selectedIndex, selectedApp]);

  if (checking) return <Spinner />;

  return (
    <>
      <EmployerSidebar />
      <DashboardNavbar />
      <main className={`${pad} pt-14 pb-16 min-h-screen bg-[#FCFCFA]`}>
        <div className="w-full px-4 sm:px-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h1 className="text-2xl font-black text-black tracking-tight">Applicants</h1>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">Review candidates, compare matches, and move applicants through your pipeline.</p>
            </div>
            <div className="text-[11px] font-medium text-neutral-400 hidden lg:block">
              Shortcuts: <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">J</kbd> / <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">K</kbd> navigate · <kbd className="px-1.5 py-0.5 bg-white text-black rounded border border-[#ECECE7]">S</kbd> shortlist
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <JobSwitcher jobs={jobOptions} activeJobId={activeJobId} countsMap={countsMap} onSelect={(id) => updateUrlParams({ jobId: id, tab: "All", a: null, panel: null, role: null })} />
                {activeJob && (
                  <button type="button" onClick={() => updateUrlParams({ role: "1", a: null, panel: null })} className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 bg-white border border-[#ECECE7] px-3.5 py-2 rounded-xl hover:text-black hover:border-neutral-300 shadow-2xs">
                    <Info size={13} /> Role Details
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
                {[["Total", stats.total, "#000000"], ["New", stats.newCount, "#3B82F6"], ["Shortlisted", stats.shortlisted, "#000000"], ["Interview", stats.interview, "#000000"], ["Hired", stats.hired, "#059669"]].map(([label, value, accent]) => (
                  <div key={label} className="bg-white rounded-xl border border-[#ECECE7] px-4 py-3 shadow-2xs">
                    <p className="text-[11px] font-semibold text-neutral-500">{label}</p>
                    <p className="text-xl font-black mt-0.5" style={{ color: accent }}>{loading ? "—" : value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-t-2xl border border-b-0 border-[#ECECE7] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                  {TABS.map((t) => {
                    const count = { All: stats.total, New: stats.newCount, Shortlisted: stats.shortlisted, Interview: stats.interview, Hired: stats.hired, Rejected: stats.rejected }[t];
                    const active = paramTab === t;
                    return (
                      <button key={t} onClick={() => updateUrlParams({ tab: t, a: null, panel: null, role: null })} className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full transition-colors whitespace-nowrap ${active ? "bg-black text-white" : "text-neutral-600 hover:bg-neutral-100"}`}>
                        <span>{t}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-500"}`}>{count}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-60">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search name, skill, city..." className="w-full pl-8 pr-3 py-1.5 text-xs font-medium rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]" />
                  </div>
                  <button onClick={exportCsv} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border border-[#ECECE7] text-neutral-700 hover:bg-[#FCFCFA] shrink-0">
                    <Download size={13} /> Export
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-b-2xl border border-[#ECECE7] overflow-hidden shadow-2xs">
                {loading ? (
                  <div className="flex items-center justify-center py-20"><div className="w-7 h-7 border-[3px] border-neutral-200 border-t-[#3B82F6] rounded-full animate-spin" /></div>
                ) : !filteredApps.length ? (
                  <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                    <Users size={34} className="text-neutral-300 mb-3" />
                    <p className="text-sm font-black text-black">{jobApps.length ? `No applicants in "${paramTab}"` : "No applicants yet"}</p>
                    <p className="text-xs font-medium text-neutral-400 mt-1 max-w-xs">
                      {jobApps.length ? "Try switching tabs or clearing your search filter." : activeJob ? `Nobody has applied to "${asText(activeJob.title)}" yet.` : "You have not posted any job yet."}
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
                            <><th className="py-2.5 px-3">Worker Type</th><th className="py-2.5 px-3">Experience</th><th className="py-2.5 px-3">Documents</th><th className="py-2.5 px-3">City</th><th className="py-2.5 px-3">Call</th></>
                          ) : (
                            <>{showMatchColumn && <th className="py-2.5 px-3">Match</th>}<th className="py-2.5 px-3">Experience</th><th className="py-2.5 px-3">City</th><th className="py-2.5 px-3">Applied</th><th className="py-2.5 px-3">Status</th></>
                          )}
                          <th className="py-2.5 px-3 pr-4 text-right">Profile</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECECE7]">
                        {filteredApps.map((app) => (
                          <ApplicantRow
                            key={app.id}
                            app={app}
                            isSkilledRole={isSkilledRole}
                            showMatchColumn={showMatchColumn}
                            isExpanded={expandedRowId === app.id}
                            isSelected={selectedApp?.id === app.id}
                            canManage={canManageApplicants(companyRole)}
                            updatingStatus={updatingStatus}
                            onToggleExpand={() => setExpandedRowId(expandedRowId === app.id ? null : app.id)}
                            onOpenDrawer={() => updateUrlParams({ a: app.id, panel: null, role: null })}
                            onUpdateStatus={updateStatus}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            <HiringCalendarPanel jobs={jobOptions} applications={applications} activeJobId={activeJobId} activeJobStats={stats} avgMatchScore={avgMatchScore} onSelectJob={(id) => updateUrlParams({ jobId: id, tab: "All", a: null, panel: null, role: null })} />
          </div>
        </div>
      </main>
      <JobDetailsDrawer open={paramRoleOpen && !selectedApp} job={activeJob} applicantCount={jobApps.length} onClose={() => updateUrlParams({ role: null })} />
      <ApplicantDrawer
        app={selectedApp}
        matchInfo={selectedApp ? computeMatch(activeJob, selectedApp) : null}
        canManage={canManageApplicants(companyRole)}
        updatingStatus={updatingStatus}
        onClose={() => updateUrlParams({ a: null, panel: null })}
        onNavigate={(dir) => {
          const next = selectedIndex + dir;
          if (next >= 0 && next < filteredApps.length) updateUrlParams({ a: filteredApps[next].id, panel: null, role: null });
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

function ApplicantRow({ app, isSkilledRole, showMatchColumn, isExpanded, isSelected, canManage, updatingStatus, onToggleExpand, onOpenDrawer, onUpdateStatus }) {
  const p = app.profile || {};
  const photo = asText(p.photoURL || app.applicantPhotoURL);
  const name = asText(app.applicantName || p.name || p.fullName) || "Applicant";
  const headline = asText(p.headline || app.headline || app.lastJobTitle || app.workerType);
  const city = [asText(p.city), asText(p.country)].filter(Boolean).join(", ") || asText(app.applicantLocation) || "—";
  const phone = asText(app.applicantPhone || p.phone);
  const pill = STATUS_PILLS[app.status] || STATUS_PILLS.Applied;
  const isNew = !app.applicationViewedAt && app.status !== "Rejected";

  return (
    <>
      <tr onClick={onOpenDrawer} className={`cursor-pointer transition-colors ${isSelected ? "bg-blue-50/40" : "hover:bg-[#FCFCFA]"}`}>
        <td onClick={(e) => { e.stopPropagation(); onToggleExpand(); }} className="py-3 pl-3 pr-1">
          <button type="button" className="p-1 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-black">{isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
        </td>
        <td className="py-3 px-3">
          <div className="flex items-center gap-2.5">
            {photo ? <img src={photo} alt="" className="w-8 h-8 rounded-full object-cover border border-[#ECECE7] shrink-0" /> : <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center text-xs font-black shrink-0">{name[0]?.toUpperCase() || "?"}</div>}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-black truncate">{name}</span>
                {isNew && <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-[#3B82F6] text-white tracking-wider shrink-0">NEW</span>}
              </div>
              {headline && <p className="text-[11px] font-medium text-neutral-400 truncate max-w-[190px]">{headline}</p>}
            </div>
          </div>
        </td>
        {isSkilledRole ? (
          <>
            <td className="py-3 px-3 text-xs font-bold text-neutral-800">{asText(app.workerType) || "—"}</td>
            <td className="py-3 px-3 text-xs font-bold text-neutral-800">{p.experienceYears ? `${p.experienceYears} yrs` : "—"}</td>
            <td className="py-3 px-3">{app.resumeURL ? <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700"><Check size={13} /> Verified</span> : <span className="text-xs text-neutral-400">Pending</span>}</td>
            <td className="py-3 px-3 text-xs font-bold text-neutral-700">{city}</td>
            <td onClick={(e) => e.stopPropagation()} className="py-3 px-3">{phone ? <a href={`tel:${phone}`} className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg bg-black text-white hover:bg-neutral-800"><Phone size={11} /> Call</a> : "—"}</td>
          </>
        ) : (
          <>
            {showMatchColumn && <td className="py-3 px-3">{app._match?.score != null ? <span className={`text-xs font-black px-2 py-0.5 rounded-md ${app._match.score >= 75 ? "bg-emerald-50 text-emerald-700" : app._match.score >= 40 ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-600"}`}>{app._match.score}%</span> : "—"}</td>}
            <td className="py-3 px-3 text-xs font-bold text-neutral-800">{p.experienceYears ? `${p.experienceYears}y` : "—"}</td>
            <td className="py-3 px-3 text-xs font-bold text-neutral-700">{city}</td>
            <td className="py-3 px-3 text-xs font-medium text-neutral-400">{timeAgo(app.appliedAt)}</td>
            <td className="py-3 px-3"><span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full inline-block" style={{ backgroundColor: pill.bg, color: pill.text, border: `1px solid ${pill.border}` }}>{app.status || "Applied"}</span></td>
          </>
        )}
        <td onClick={(e) => { e.stopPropagation(); onOpenDrawer(); }} className="py-3 px-3 pr-4 text-right">
          <button type="button" className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#ECECE7] bg-white text-black hover:border-neutral-300 hover:bg-[#FCFCFA] whitespace-nowrap"><Eye size={12} /> View profile</button>
        </td>
      </tr>
      {isExpanded && (
        <tr className="bg-[#FCFCFA]">
          <td colSpan={isSkilledRole || showMatchColumn ? 8 : 7} className="px-5 py-3.5 border-b border-[#ECECE7]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-2 min-w-0">
                {app._match?.checks?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {app._match.checks.map((c, i) => (
                      <span key={i} className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${c.matched ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-600 border-rose-200"}`}>
                        {c.matched ? <Check size={10} /> : <X size={10} />} {c.label}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-neutral-600">
                  {phone && <span>Phone: <strong className="text-black">{phone}</strong></span>}
                  {app.applicantEmail && <span>Email: <strong className="text-black">{app.applicantEmail}</strong></span>}
                  {app.resumeURL && <a href={app.resumeURL} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-bold text-[#3B82F6] hover:underline">Resume ↗</a>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => onUpdateStatus(app.id, "Rejected")} disabled={!canManage || updatingStatus || app.status === "Rejected"} className="text-xs font-black px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-40">Reject</button>
                <button type="button" onClick={() => onUpdateStatus(app.id, "Shortlisted")} disabled={!canManage || updatingStatus || app.status === "Shortlisted"} className="text-xs font-black px-3.5 py-1.5 rounded-lg bg-[#3B82F6] text-white hover:bg-blue-600 disabled:opacity-50">{app.status === "Shortlisted" ? "Shortlisted ✓" : "Shortlist"}</button>
                <button type="button" onClick={onOpenDrawer} className="text-xs font-bold px-2.5 py-1.5 text-neutral-700 hover:text-black">View full profile →</button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function EmployerApplicantsPage() {
  return <Suspense fallback={<Spinner />}><ApplicantsContent /></Suspense>;
}