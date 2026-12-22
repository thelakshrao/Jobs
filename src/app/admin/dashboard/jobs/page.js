"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { signOut } from "firebase/auth";
import AdminSidebar, { getStoredSidebarCollapsed, TOGGLE_EVENT } from "@/adminComponents/AdminSidebar";
import {
  Search, ChevronUp, ChevronDown, ChevronsUpDown, Pencil, Trash2, CheckCircle2,
  XCircle, ChevronLeft, ChevronRight, X, Briefcase, Sparkles, Plus, MapPin, SlidersHorizontal,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const PAGE_SIZE = 8;
const STATUS_PILL = { Open: "bg-emerald-50 text-emerald-700 border-emerald-200/80", Active: "bg-emerald-50 text-emerald-700 border-emerald-200/80", Paused: "bg-amber-50 text-amber-700 border-amber-200/80", Closed: "bg-rose-50 text-rose-600 border-rose-200/80", Draft: "bg-black/5 text-black/65 border-black/10" };
const STATUS_DOT = { Open: "bg-emerald-500", Active: "bg-emerald-500", Paused: "bg-amber-500", Closed: "bg-rose-500", Draft: "bg-black/40" };
const STATUS_OPTIONS = ["All Status", "Open", "Draft", "Paused", "Closed"];

const toDate = (v) => { const d = typeof v?.toDate === "function" ? v.toDate() : new Date(v); return isNaN(d.getTime()) ? null : d; };
const formatDate = (v) => toDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) || "—";
const dateMs = (v) => toDate(v)?.getTime() || 0;
const getInitials = (n) => { const p = (n || "JA").trim().split(/\s+/).filter(Boolean); return p.length === 1 ? p[0].slice(0, 2).toUpperCase() : (p[0][0] + p.at(-1)[0]).toUpperCase(); };

const MiniSparkline = ({ values = [20, 45, 32, 68, 92], color = BRAND_BLUE }) => {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-1.5 h-12 shrink-0">
      {values.map((v, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="w-1.5 h-8 rounded-full bg-black/6 flex items-end overflow-hidden">
            <div className="w-full rounded-full" style={{ height: `${Math.max(18, Math.round((v / max) * 100))}%`, backgroundColor: i === values.length - 1 ? color : "rgba(0,0,0,0.14)" }} />
          </div>
          <span className="text-[9px] font-bold text-black/35">{"MTWTF"[i]}</span>
        </div>
      ))}
    </div>
  );
};

const SortHeader = ({ label, field, sortField, sortDir, onSort }) => {
  const active = sortField === field, Icon = !active ? ChevronsUpDown : sortDir === "asc" ? ChevronUp : ChevronDown;
  return (
    <th className="px-4 py-3.5">
      <button onClick={() => onSort(field)} className={`flex items-center gap-1.5 uppercase tracking-wider font-extrabold text-[10.5px] transition cursor-pointer ${active ? "text-[#000000]" : "text-black/45 hover:text-[#000000]"}`}>
        {label}<Icon size={12} style={{ color: active ? BRAND_BLUE : undefined }} />
      </button>
    </th>
  );
};

export default function AdminJobsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [deptFilter, setDeptFilter] = useState("All Categories");
  const [locationQuery, setLocationQuery] = useState("");
  const [jobTypeFilter, setJobTypeFilter] = useState("All Job Types");
  const [workTypeFilter, setWorkTypeFilter] = useState("All Work Types");
  const [sortField, setSortField] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [bulkWorking, setBulkWorking] = useState(false);

  useEffect(() => {
    setCollapsed(getStoredSidebarCollapsed());
    const h = () => setCollapsed(getStoredSidebarCollapsed());
    window.addEventListener(TOGGLE_EVENT, h);
    return () => window.removeEventListener(TOGGLE_EVENT, h);
  }, []);

  useEffect(() => {
    return auth.onAuthStateChanged(async (user) => {
      if (!user) return router.replace("/admin");
      try { await api("/api/admin/me"); setChecking(false); }
      catch { await signOut(auth).catch(() => { }); router.replace("/admin"); }
    });
  }, [router]);

  useEffect(() => {
    if (checking) return;
    setLoading(true);
    api("/api/admin/jobs?scope=all")
      .then((res) => setJobs(res.jobs || []))
      .catch((err) => console.error("Error loading jobs:", err))
      .finally(() => setLoading(false));
  }, [checking]);

  const metrics = useMemo(() => ({
    total: jobs.length,
    open: jobs.filter((j) => ["Open", "Active"].includes(j.status)).length,
    drafts: jobs.filter((j) => j.status === "Draft").length,
    totalApplicants: jobs.reduce((s, j) => s + (Number(j.applicants) || 0), 0),
    maxApplicants: Math.max(...jobs.map((j) => Number(j.applicants) || 0), 10),
  }), [jobs]);

  const uniq = (label, key) => [label, ...new Set(jobs.map((j) => j[key]).filter((v) => v?.trim()))].sort();
  const departments = useMemo(() => uniq("All Categories", "department"), [jobs]);
  const jobTypes = useMemo(() => uniq("All Job Types", "jobType"), [jobs]);
  const workTypes = useMemo(() => uniq("All Work Types", "workType"), [jobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase(), lq = locationQuery.trim().toLowerCase();
    return jobs
      .filter((j) =>
        (!q || (j.title || "").toLowerCase().includes(q) || (j.companyName || "").toLowerCase().includes(q)) &&
        (statusFilter === "All Status" || j.status === statusFilter) &&
        (deptFilter === "All Categories" || j.department === deptFilter) &&
        (!lq || (j.location || "").toLowerCase().includes(lq) || (j.targetCountry || "").toLowerCase().includes(lq)) &&
        (jobTypeFilter === "All Job Types" || j.jobType === jobTypeFilter) &&
        (workTypeFilter === "All Work Types" || j.workType === workTypeFilter)
      )
      .sort((a, b) => {
        const cmp = sortField === "title" ? (a.title || "").localeCompare(b.title || "") : sortField === "companyName" ? (a.companyName || "").localeCompare(b.companyName || "") : sortField === "department" ? (a.department || "").localeCompare(b.department || "") : sortField === "status" ? (a.status || "").localeCompare(b.status || "") : sortField === "applicants" ? (a.applicants || 0) - (b.applicants || 0) : dateMs(a.createdAt) - dateMs(b.createdAt);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [jobs, search, statusFilter, deptFilter, locationQuery, jobTypeFilter, workTypeFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [search, statusFilter, deptFilter, locationQuery, jobTypeFilter, workTypeFilter]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [totalPages, page]);

  const handleSort = (f) => sortField === f ? setSortDir((d) => (d === "asc" ? "desc" : "asc")) : (setSortField(f), setSortDir("asc"));
  const toggleSelect = (id) => setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((j) => selected.has(j.id));
  const toggleSelectAll = () => setSelected((p) => { const n = new Set(p); pageRows.forEach((j) => allOnPageSelected ? n.delete(j.id) : n.add(j.id)); return n; });

  const mutateStatus = async (ids, status) => {
    setBulkWorking(true);
    try {
      await api("/api/admin/jobs", { method: "PATCH", body: JSON.stringify({ ids, status }) });
      const idSet = new Set(ids);
      setJobs((prev) => prev.map((j) => (idSet.has(j.id) ? { ...j, status } : j)));
      if (ids.length > 1) setSelected(new Set());
    } finally { setBulkWorking(false); }
  };

  const mutateDelete = async (ids) => {
    if (!window.confirm(`Delete ${ids.length} job listing${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) return;
    setBulkWorking(true);
    try {
      await api("/api/admin/jobs", { method: "DELETE", body: JSON.stringify({ ids }) });
      const idSet = new Set(ids);
      setJobs((prev) => prev.filter((j) => !idSet.has(j.id)));
      setSelected((prev) => new Set([...prev].filter((id) => !idSet.has(id))));
    } finally { setBulkWorking(false); }
  };

  if (checking) return <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" /></div>;
  const selectedIds = Array.from(selected);
  const hasFilters = search.trim() || statusFilter !== "All Status" || deptFilter !== "All Categories" || locationQuery.trim() || jobTypeFilter !== "All Job Types" || workTypeFilter !== "All Work Types";

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Job Listings</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}><Sparkles size={11} />Portal Directory</span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">Monitor, approve, and manage every employer and platform job listing.</p>
            </div>
            <button onClick={() => router.push("/admin/dashboard/admincreatejob")} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 cursor-pointer self-start"><Plus size={14} style={{ color: BRAND_BLUE }} />Post New Job</button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              ["Total Listings", metrics.total, "All registered jobs", null, <div key="b" className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}><Briefcase size={20} /></div>],
              ["Active & Open", metrics.open, "Accepting candidates", "#10b981", <MiniSparkline key="o" values={[35, 50, 42, 74, 96]} color="#10b981" />],
              ["Pending Drafts", metrics.drafts, "Awaiting approval", "#f59e0b", <MiniSparkline key="d" values={[60, 45, 55, 30, 40]} color="#f59e0b" />],
              ["Total Applicants", metrics.totalApplicants, "Across all roles", BRAND_BLUE, <MiniSparkline key="a" values={[22, 48, 61, 80, 100]} color={BRAND_BLUE} />],
            ].map(([label, val, sub, color, right]) => (
              <div key={label} className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">{label}</p>
                  <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1.5">{loading ? "—" : val}</p>
                  <p className="text-[11px] font-semibold mt-1" style={{ color: color || "rgba(0,0,0,0.45)" }}>{sub}</p>
                </div>
                {right}
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-black/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-black/60"><SlidersHorizontal size={13} style={{ color: BRAND_BLUE }} /><span>Filter &amp; Locate Roles</span></div>
              {hasFilters && <button onClick={() => { setSearch(""); setStatusFilter("All Status"); setDeptFilter("All Categories"); setLocationQuery(""); setJobTypeFilter("All Job Types"); setWorkTypeFilter("All Work Types"); }} className="text-xs font-extrabold hover:underline cursor-pointer" style={{ color: BRAND_BLUE }}>Reset all filters</button>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40" />
                <input value={locationQuery} onChange={(e) => setLocationQuery(e.target.value)} placeholder="City, state, or target country..." className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
              {[[statusFilter, setStatusFilter, STATUS_OPTIONS], [jobTypeFilter, setJobTypeFilter, jobTypes], [workTypeFilter, setWorkTypeFilter, workTypes], [deptFilter, setDeptFilter, departments]].map(([val, setVal, opts], idx) => (
                <select key={idx} value={val} onChange={(e) => setVal(e.target.value)} className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#3B82F6] cursor-pointer">{opts.map((o) => <option key={o}>{o}</option>)}</select>
              ))}
            </div>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border" style={{ backgroundColor: "#3B82F60F", borderColor: "#3B82F638" }}>
              <p className="text-xs font-extrabold" style={{ color: BRAND_BLUE }}>{selected.size} listing{selected.size > 1 ? "s" : ""} selected</p>
              <div className="flex items-center gap-2">
                <button onClick={() => mutateStatus(selectedIds, "Open")} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"><CheckCircle2 size={13} />Approve</button>
                <button onClick={() => mutateStatus(selectedIds, "Closed")} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"><XCircle size={13} />Close</button>
                <button onClick={() => mutateDelete(selectedIds)} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"><Trash2 size={13} />Delete</button>
                <button onClick={() => setSelected(new Set())} disabled={bulkWorking} className="w-7 h-7 rounded-xl flex items-center justify-center text-black/50 hover:bg-white cursor-pointer"><X size={14} /></button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5"><h2 className="text-base sm:text-lg font-extrabold">All Job Listings</h2><span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-black/6 text-black/65 tabular-nums">{filtered.length}</span></div>
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs or employers..." className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? <div className="p-12 text-center text-xs font-bold text-black/45">Loading job listings…</div> : !filtered.length ? <div className="p-12 text-center text-xs font-bold text-black/45">No jobs match your filters.</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                        <th className="px-4 py-3.5 w-10"><input type="checkbox" checked={allOnPageSelected} onChange={toggleSelectAll} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></th>
                        <SortHeader label="Job Role" field="title" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Employer" field="companyName" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Department" field="department" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Status" field="status" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Applicants" field="applicants" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Posted" field="createdAt" {...{ sortField, sortDir, onSort: handleSort }} />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {pageRows.map((job) => {
                        const pct = Math.min(100, Math.round(((job.applicants || 0) / Math.max(metrics.maxApplicants, 1)) * 100));
                        return (
                          <tr key={job.id} className="hover:bg-[#FCFCFA] transition-colors">
                            <td className="px-4 py-3.5"><input type="checkbox" checked={selected.has(job.id)} onChange={() => toggleSelect(job.id)} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold flex items-center justify-center shrink-0">{getInitials(job.title || job.companyName)}</div>
                                <div className="min-w-0"><p className="font-extrabold text-[13.5px] truncate">{job.title || "Untitled"}</p><p className="text-[11px] font-medium text-black/45 truncate">{[job.location || job.targetCountry, job.jobType].filter(Boolean).join(" · ") || "Remote / Global"}</p></div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-bold text-black/70">{job.companyName || "—"}</td>
                            <td className="px-4 py-3.5">{job.department ? <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-md" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}>{job.department}</span> : <span className="text-xs text-black/40">—</span>}</td>
                            <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${STATUS_PILL[job.status] || "bg-black/5 text-black/65 border-black/10"}`}><span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[job.status] || "bg-black/40"}`} />{job.status || "—"}</span></td>
                            <td className="px-4 py-3.5"><div className="flex items-center gap-2.5 min-w-[105px]"><div className="flex-1 h-1.5 rounded-full bg-black/8 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${job.applicants > 0 ? Math.max(10, pct) : 0}%`, backgroundColor: job.applicants > 0 ? BRAND_BLUE : "transparent" }} /></div><span className="text-xs font-extrabold tabular-nums w-6 text-right">{job.applicants || 0}</span></div></td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums">{formatDate(job.createdAt)}</td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-end gap-1.5">
                                <button onClick={() => router.push(`/admin/dashboard/jobs/${job.id}/edit`)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 cursor-pointer"><Pencil size={11} />Edit</button>
                                {job.status === "Draft" && (
                                  <>
                                    <button onClick={() => mutateStatus([job.id], "Open")} title="Approve" className="w-8 h-8 rounded-xl flex items-center justify-center text-emerald-700 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 cursor-pointer"><CheckCircle2 size={14} /></button>
                                    <button onClick={() => mutateStatus([job.id], "Closed")} title="Reject" className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 cursor-pointer"><XCircle size={14} /></button>
                                  </>
                                )}
                                <button onClick={() => mutateDelete([job.id])} title="Delete" className="w-8 h-8 rounded-xl flex items-center justify-center text-black/55 bg-[#FCFCFA] border border-black/12 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 cursor-pointer"><Trash2 size={13} /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {!loading && filtered.length > 0 && (
                <div className="px-5 py-3.5 border-t border-black/10 bg-[#FCFCFA] flex items-center justify-between">
                  <p className="text-xs font-bold text-black/50 tabular-nums">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</p>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="w-8 h-8 rounded-xl flex items-center justify-center bg-white border border-black/12 text-black/60 disabled:opacity-40 hover:border-[#000000] cursor-pointer"><ChevronLeft size={14} /></button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1).reduce((acc, p, i, arr) => (i > 0 && p - arr[i - 1] > 1 && acc.push("…"), acc.push(p), acc), []).map((p, i) => p === "…" ? <span key={i} className="w-8 h-8 flex items-center justify-center text-black/40 text-xs font-extrabold">…</span> : <button key={p} onClick={() => setPage(p)} className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold cursor-pointer ${p === page ? "bg-[#000000] text-[#FCFCFA]" : "bg-white text-black/65 border border-black/12 hover:border-[#000000]"}`}>{p}</button>)}
                    <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="w-8 h-8 rounded-xl flex items-center justify-center bg-white border border-black/12 text-black/60 disabled:opacity-40 hover:border-[#000000] cursor-pointer"><ChevronRight size={14} /></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}