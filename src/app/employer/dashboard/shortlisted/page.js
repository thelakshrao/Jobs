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
import { Search, Download, Check, Info, Eye, Star, Calendar, Award, Clock, FileCheck2, MessageCircle, ArrowRight, XCircle } from "lucide-react";

const PIPELINE_TABS = ["All", "Shortlisted", "Interview", "Hired", "Rejected"];
const STATUS_PILLS = {
  Shortlisted: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  Interview: { bg: "#fefce8", text: "#854d0e", border: "#fef08a" },
  Hired: { bg: "#ecfdf5", text: "#065f46", border: "#a7f3d0" },
  Rejected: { bg: "#fef2f2", text: "#991b1b", border: "#fecaca" },
};
const asText = (v) => (v == null ? "" : typeof v === "string" || typeof v === "number" ? String(v) : "");
const normalizeStatus = (s) => (s === "Interviewing" ? "Interview" : s || "Shortlisted");
const formatDate = (v) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const Spinner = () => <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" /></div>;

function ShortlistedContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pad = useSidebarPad();

  const paramJobId = searchParams.get("jobId") || searchParams.get("projectId") || "";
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
    Object.entries(updates).forEach(([k, v]) => (v == null || v === "" ? params.delete(k) : params.set(k, v)));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return router.replace("/employer/onboarding");
      try {
        const res = await api("/api/employer/applicants?pipeline=true");
        if (!res?.employer) return router.replace("/employer/onboarding");
        setCompanyRole(res.employer.companyRole || "Owner");
        setEmployerName(`${res.employer.first_name || ""} ${res.employer.last_name || ""}`.trim() || "Hiring Team");
        setJobsMap(Object.fromEntries((res.jobs || []).map((j) => [j.id, j])));
        setApplications((res.applications || []).map((a) => ({ ...a, status: normalizeStatus(a.status) })));
        setChecking(false);
      } catch (err) {
        console.error("Shortlisted fetch error:", err);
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
      if (!map.has(a.jobId)) map.set(a.jobId, { id: a.jobId, title: asText(a.jobTitle) || "Untitled Role", type: "job" });
    });
    return { jobOptions: Array.from(map.values()), countsMap: counts };
  }, [jobsMap, applications]);

  const activeJobId = paramJobId || jobOptions[0]?.id || "";
  const activeJob = jobsMap[activeJobId] || jobOptions.find((j) => j.id === activeJobId) || null;
  const jobApps = useMemo(() => applications.filter((a) => a.jobId === activeJobId), [applications, activeJobId]);

  const stats = useMemo(() => {
    const shortlisted = jobApps.filter((a) => a.status === "Shortlisted").length;
    const interview = jobApps.filter((a) => a.status === "Interview").length;
    const hired = jobApps.filter((a) => a.status === "Hired").length;
    const rejected = jobApps.filter((a) => a.status === "Rejected").length;
    const activeTotal = shortlisted + interview + hired;
    return { total: jobApps.length, shortlisted, interview, hired, rejected, hireRate: activeTotal ? Math.round((hired / activeTotal) * 100) : 0 };
  }, [jobApps]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const w = { Hired: 4, Interview: 3, Shortlisted: 2, Rejected: 1 };
    return jobApps
      .filter((a) => paramTab === "All" || normalizeStatus(a.status) === paramTab)
      .filter((a) => !q || `${asText(a.applicantName)} ${asText(a.applicantLocation)} ${asText(a.profile?.headline)}`.toLowerCase().includes(q))
      .sort((a, b) => (w[b.status] || 0) - (w[a.status] || 0));
  }, [jobApps, paramTab, searchQuery]);

  const selectedIndex = filteredApps.findIndex((a) => a.id === paramAppId);
  const selectedApp = !paramRoleOpen && paramAppId ? (selectedIndex >= 0 ? filteredApps[selectedIndex] : jobApps.find((a) => a.id === paramAppId) || null) : null;

  const updateStatus = async (appId, rawStatus, extraMeta = {}) => {
    if (!canManageApplicants(companyRole)) return alert("Viewers cannot change candidate status.");
    const status = normalizeStatus(rawStatus);
    setUpdatingStatus(true);
    try {
      const note = extraMeta.note?.trim()
        ? { text: `[${status}] ${extraMeta.note.trim()}`, author: employerName, createdAt: new Date().toISOString() }
        : null;
      await api(`/api/employer/applications/${encodeURIComponent(appId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note, interviewDate: extraMeta.interviewDate, offerRoleTitle: extraMeta.offerRoleTitle }),
      });
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status, ...(note ? { notes: [...(a.notes || []), note] } : {}) } : a))
      );
    } catch (e) {
      console.error("Status update error:", e);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const openStageModal = (app, targetStatus) => {
    setStageModal({ app, targetStatus });
    setStageNote("");
    setInterviewDate(app?.hiringRecord?.interviewScheduledFor || "");
    setOfferRoleTitle(asText(app?.jobTitle) || "");
  };

  const exportCsv = () => {
    const rows = filteredApps.map((a) => [a.applicantName, a.applicantEmail, a.applicantPhone, a.applicantLocation, normalizeStatus(a.status)].map((v) => `"${asText(v)}"`).join(","));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([["Name,Email,Phone,City,Stage", ...rows].join("\n")], { type: "text/csv;charset=utf-8;" }));
    link.download = `shortlisted-${activeJobId || "export"}.csv`;
    link.click();
  };

  if (checking) return <Spinner />;

  return (
    <>
      <EmployerSidebar />
      <DashboardNavbar />
      <main className={`${pad} pt-14 pb-16 min-h-screen bg-[#FCFCFA]`}>
        <div className="w-full px-4 sm:px-6 pt-5">
          <div className="mb-4">
            <h1 className="text-2xl font-black text-black tracking-tight">Shortlisted & Hiring Pipeline</h1>
            <p className="text-xs font-medium text-neutral-500 mt-0.5">Schedule interviews, finalize hires, and maintain hiring records in each candidate&apos;s file.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <JobSwitcher jobs={jobOptions} activeJobId={activeJobId} countsMap={countsMap} onSelect={(id) => updateUrlParams({ jobId: id, tab: "All", a: null, panel: null, role: null })} />
            {activeJob && (
              <button type="button" onClick={() => updateUrlParams({ role: "1", a: null, panel: null })} className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 bg-white border border-[#ECECE7] px-3.5 py-2 rounded-xl hover:text-black shadow-2xs">
                <Info size={13} /> Role Details
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
            {[["In Pipeline", stats.total, "#000000"], ["Shortlisted", stats.shortlisted, "#3B82F6"], ["In Interview", stats.interview, "#B45309"], ["Hired", stats.hired, "#059669"], ["Hire Rate", `${stats.hireRate}%`, "#000000"]].map(([label, value, accent]) => (
              <div key={label} className="bg-white rounded-xl border border-[#ECECE7] px-4 py-3 shadow-2xs">
                <p className="text-[11px] font-semibold text-neutral-500">{label}</p>
                <p className="text-xl font-black mt-0.5" style={{ color: accent }}>{loading ? "—" : value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-t-2xl border border-b-0 border-[#ECECE7] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {PIPELINE_TABS.map((t) => {
                const count = { All: stats.total, Shortlisted: stats.shortlisted, Interview: stats.interview, Hired: stats.hired, Rejected: stats.rejected }[t];
                const active = paramTab === t;
                return (
                  <button key={t} onClick={() => updateUrlParams({ tab: t, a: null, panel: null, role: null })} className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap ${active ? "bg-black text-white" : "text-neutral-600 hover:bg-neutral-100"}`}>
                    {t} <span className={`text-[10px] px-1.5 rounded-full ${active ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-500"}`}>{count}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search shortlisted candidates..." className="w-full pl-8 pr-3 py-1.5 text-xs font-medium rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]" />
              </div>
              <button onClick={exportCsv} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border border-[#ECECE7] text-neutral-700 hover:bg-[#FCFCFA] shrink-0">
                <Download size={13} /> Export
              </button>
            </div>
          </div>

          <div className="bg-white rounded-b-2xl border border-[#ECECE7] p-4 shadow-2xs space-y-3">
            {loading ? (
              <div className="flex items-center justify-center py-20"><div className="w-7 h-7 border-[3px] border-neutral-200 border-t-[#3B82F6] rounded-full animate-spin" /></div>
            ) : !filteredApps.length ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Star size={34} className="text-neutral-300 mb-3" />
                <p className="text-sm font-black text-black">No candidates in &ldquo;{paramTab}&rdquo;</p>
                <p className="text-xs text-neutral-400 mt-1">Shortlist applicants from the Applicants page to move them here.</p>
              </div>
            ) : filteredApps.map((app) => {
              const status = normalizeStatus(app.status);
              const pill = STATUS_PILLS[status] || STATUS_PILLS.Shortlisted;
              const name = asText(app.applicantName || app.profile?.name) || "Candidate";
              const wa = asText(app.applicantPhone || app.profile?.phone).replace(/\D/g, "");
              const stages = ["Shortlisted", "Interview", "Hired"];
              const currentIdx = stages.indexOf(status);

              return (
                <div key={app.id} onClick={() => updateUrlParams({ a: app.id, panel: null, role: null })} className={`rounded-2xl border p-4 cursor-pointer transition-all ${selectedApp?.id === app.id ? "border-[#3B82F6] bg-blue-50/25" : status === "Hired" ? "border-emerald-200 bg-emerald-50/20" : "border-[#ECECE7] bg-[#FCFCFA] hover:bg-white"}`}>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center text-sm font-black shrink-0">{name[0]?.toUpperCase() || "?"}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-black text-black truncate">{name}</h3>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full" style={{ backgroundColor: pill.bg, color: pill.text, border: `1px solid ${pill.border}` }}>{status}</span>
                        </div>
                        <p className="text-xs text-neutral-500 truncate mt-0.5">{[app.profile?.headline, app.applicantLocation].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-[#ECECE7] shrink-0">
                      {stages.map((st, idx) => (
                        <div key={st} className="flex items-center gap-1.5">
                          <button type="button" disabled={!canManageApplicants(companyRole) || updatingStatus} onClick={() => (st === "Interview" || st === "Hired") && openStageModal(app, st)} className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg ${idx === currentIdx && status !== "Rejected" ? (st === "Hired" ? "bg-emerald-600 text-white" : "bg-black text-white") : idx < currentIdx && status !== "Rejected" ? "bg-emerald-50 text-emerald-700" : "text-neutral-400 hover:text-black"}`}>
                            {status !== "Rejected" && idx <= currentIdx && <Check size={11} strokeWidth={3} />} {st}
                          </button>
                          {idx < stages.length - 1 && <ArrowRight size={12} className="text-neutral-300" />}
                        </div>
                      ))}
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 flex-wrap shrink-0">
                      {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200"><MessageCircle size={12} /> WhatsApp</a>}
                      <button type="button" onClick={() => updateUrlParams({ a: app.id, panel: "profile", role: null })} className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#ECECE7] bg-white text-black"><Eye size={12} /> Candidate File</button>
                      {status === "Shortlisted" && canManageApplicants(companyRole) && <button type="button" onClick={() => openStageModal(app, "Interview")} className="inline-flex items-center gap-1 text-[11px] font-black px-3 py-1.5 rounded-lg bg-[#3B82F6] text-white"><Calendar size={12} /> Schedule</button>}
                      {status === "Interview" && canManageApplicants(companyRole) && <button type="button" onClick={() => openStageModal(app, "Hired")} className="inline-flex items-center gap-1 text-[11px] font-black px-3 py-1.5 rounded-lg bg-emerald-600 text-white"><Award size={12} /> Hire</button>}
                      {status !== "Rejected" && status !== "Hired" && canManageApplicants(companyRole) && <button type="button" onClick={() => updateStatus(app.id, "Rejected")} className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600"><XCircle size={14} /></button>}
                    </div>
                  </div>
                  {(app.shortlistedAt || app.interviewAt || app.hiredAt) && (
                    <div className="mt-3 pt-2.5 border-t border-[#ECECE7] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-neutral-600">
                      <span className="inline-flex items-center gap-1 font-black text-neutral-400 uppercase text-[10px]"><FileCheck2 size={12} /> Trail:</span>
                      {app.shortlistedAt && <span className="inline-flex items-center gap-1"><Clock size={11} className="text-blue-500" /> Shortlisted {formatDate(app.shortlistedAt)}</span>}
                      {app.interviewAt && <span className="inline-flex items-center gap-1"><Calendar size={11} className="text-amber-600" /> Interview {formatDate(app.interviewAt)}</span>}
                      {app.hiredAt && <span className="inline-flex items-center gap-1 text-emerald-700 font-black"><Award size={11} /> Hired {formatDate(app.hiredAt)}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {stageModal && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/30 backdrop-blur-xs" onClick={() => setStageModal(null)}>
          <form onSubmit={async (e) => { e.preventDefault(); await updateStatus(stageModal.app.id, stageModal.targetStatus, { note: stageNote, interviewDate, offerRoleTitle }); setStageModal(null); }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-[#ECECE7] w-full max-w-md p-5 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-black">{stageModal.targetStatus === "Hired" ? "Finalize Hire" : "Schedule Interview"}</h3>
            {stageModal.targetStatus === "Interview" && <input type="text" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} placeholder="e.g. 25 Dec 2026, 3:00 PM IST" className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA]" />}
            {stageModal.targetStatus === "Hired" && <input type="text" value={offerRoleTitle} onChange={(e) => setOfferRoleTitle(e.target.value)} placeholder="Role title" className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA]" />}
            <textarea rows={3} value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="Notes..." className="w-full text-xs px-3 py-2 rounded-xl border border-[#ECECE7] bg-[#FCFCFA]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setStageModal(null)} className="text-xs font-bold px-3.5 py-2 rounded-xl border border-[#ECECE7]">Cancel</button>
              <button type="submit" disabled={updatingStatus} className={`text-xs font-black px-4 py-2 rounded-xl text-white ${stageModal.targetStatus === "Hired" ? "bg-emerald-600" : "bg-[#3B82F6]"}`}>Save</button>
            </div>
          </form>
        </div>
      )}

      <JobDetailsDrawer open={paramRoleOpen && !selectedApp} job={activeJob} applicantCount={jobApps.length} onClose={() => updateUrlParams({ role: null })} />
      <ApplicantDrawer
        app={selectedApp}
        matchInfo={null}
        canManage={canManageApplicants(companyRole)}
        updatingStatus={updatingStatus}
        onClose={() => updateUrlParams({ a: null, panel: null })}
        onNavigate={(dir) => { const next = selectedIndex + dir; if (next >= 0 && next < filteredApps.length) updateUrlParams({ a: filteredApps[next].id, panel: null, role: null }); }}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredApps.length - 1}
        onUpdateStatus={(id, st) => (st === "Interview" || st === "Hired") ? openStageModal(applications.find((a) => a.id === id), st) : updateStatus(id, st)}
        onSaveNote={(id, text) => updateStatus(id, selectedApp?.status || "Shortlisted", { note: text })}
        onMarkViewed={() => { }}
        activePanel={paramPanel}
        onSetPanel={(p) => updateUrlParams({ panel: p })}
      />
    </>
  );
}

export default function EmployerShortlistedPage() {
  return <Suspense fallback={<Spinner />}><ShortlistedContent /></Suspense>;
}