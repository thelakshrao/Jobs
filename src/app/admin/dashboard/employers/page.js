"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { signOut } from "firebase/auth";
import AdminSidebar, { getStoredSidebarCollapsed, TOGGLE_EVENT } from "@/adminComponents/AdminSidebar";
import {
  Search, ChevronUp, ChevronDown, ChevronsUpDown, Eye, Ban, ShieldCheck,
  Trash2, ChevronLeft, ChevronRight, X, Globe, Mail, Calendar, Building2, Sparkles,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const PAGE_SIZE = 6;
const STATUS_PILL = { Verified: "bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25", Unverified: "bg-amber-50 text-amber-700 border-amber-200/80", Banned: "bg-rose-50 text-rose-600 border-rose-200/80" };
const STATUS_DOT = { Verified: "bg-[#3B82F6]", Unverified: "bg-amber-500", Banned: "bg-rose-500" };
const STATUS_OPTIONS = ["All Status", "Verified", "Unverified", "Banned"];
const JOB_STATUS_PILL = { Open: "bg-emerald-50 text-emerald-700 border-emerald-200/80", Active: "bg-emerald-50 text-emerald-700 border-emerald-200/80", Paused: "bg-amber-50 text-amber-700 border-amber-200/80", Closed: "bg-rose-50 text-rose-600 border-rose-200/80", Draft: "bg-black/5 text-black/65 border-black/10" };

const toDate = (v) => { const d = typeof v?.toDate === "function" ? v.toDate() : new Date(v); return isNaN(d.getTime()) ? null : d; };
const formatDate = (v) => toDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) || "—";
const dateMs = (v) => toDate(v)?.getTime() || 0;
const employerStatus = (e) => (e.banned ? "Banned" : e.verified ? "Verified" : "Unverified");

const MiniSparkline = ({ values = [25, 45, 38, 70, 95], color = BRAND_BLUE }) => {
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

const RadialScoreRing = ({ value = 0, max = 10, verified = false }) => {
  const r = 15, c = 2 * Math.PI * r, pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div className="relative w-10 h-10 inline-flex items-center justify-center shrink-0">
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 38 38">
        <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="3" />
        <circle cx="19" cy="19" r={r} fill="none" stroke={verified ? BRAND_BLUE : "#f59e0b"} strokeWidth="3" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} strokeLinecap="round" />
      </svg>
      <span className="absolute text-[11px] font-extrabold tabular-nums">{value}</span>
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

export default function AdminEmployersPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [employers, setEmployers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [sortField, setSortField] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState(null);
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
    api("/api/admin/employers")
      .then((res) => { setEmployers(res.employers || []); setJobs(res.jobs || []); })
      .catch((err) => console.error("Error loading employers:", err))
      .finally(() => setLoading(false));
  }, [checking]);

  const rows = useMemo(() => {
    const jobMap = new Map();
    jobs.forEach((j) => {
      const k = j.employerUid || j.employerId;
      if (!k) return;
      if (!jobMap.has(k)) jobMap.set(k, []);
      jobMap.get(k).push(j);
    });
    return employers.map((e) => {
      const list = jobMap.get(e.uid || e.id) || [];
      return { ...e, status: employerStatus(e), jobsPosted: list.length, jobsList: list };
    });
  }, [employers, jobs]);

  const metrics = useMemo(() => ({
    total: rows.length,
    verified: rows.filter((e) => e.status === "Verified").length,
    unverified: rows.filter((e) => e.status === "Unverified").length,
    banned: rows.filter((e) => e.status === "Banned").length,
    maxJobs: Math.max(...rows.map((e) => e.jobsPosted || 0), 5),
  }), [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((e) => (!q || (e.company || "").toLowerCase().includes(q) || (e.email || "").toLowerCase().includes(q)) && (statusFilter === "All Status" || e.status === statusFilter))
      .sort((a, b) => {
        const cmp = sortField === "company" ? (a.company || "").localeCompare(b.company || "") : sortField === "jobsPosted" ? a.jobsPosted - b.jobsPosted : sortField === "status" ? a.status.localeCompare(b.status) : dateMs(a.createdAt) - dateMs(b.createdAt);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [rows, search, statusFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [search, statusFilter]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [totalPages, page]);

  const handleSort = (f) => sortField === f ? setSortDir((d) => (d === "asc" ? "desc" : "asc")) : (setSortField(f), setSortDir("asc"));
  const toggleSelect = (id) => setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((e) => selected.has(e.id));
  const toggleSelectAll = () => setSelected((p) => { const n = new Set(p); pageRows.forEach((e) => allOnPageSelected ? n.delete(e.id) : n.add(e.id)); return n; });

  const patchEmployers = async (ids, patch, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBulkWorking(true);
    try {
      await api("/api/admin/employers", { method: "PATCH", body: JSON.stringify({ ids, ...patch }) });
      const idSet = new Set(ids);
      setEmployers((prev) => prev.map((e) => (idSet.has(e.id) ? { ...e, ...patch } : e)));
      if (ids.length > 1) setSelected(new Set());
      if (viewing && idSet.has(viewing.id)) setViewing((v) => v ? { ...v, ...patch, status: employerStatus({ ...v, ...patch }) } : v);
    } finally { setBulkWorking(false); }
  };

  const deleteEmployers = async (ids) => {
    if (!window.confirm(`Delete ${ids.length} employer account${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) return;
    setBulkWorking(true);
    try {
      await api("/api/admin/employers", { method: "DELETE", body: JSON.stringify({ ids }) });
      const idSet = new Set(ids);
      setEmployers((prev) => prev.filter((e) => !idSet.has(e.id)));
      setSelected((prev) => new Set([...prev].filter((id) => !idSet.has(id))));
      if (viewing && idSet.has(viewing.id)) setViewing(null);
    } finally { setBulkWorking(false); }
  };

  if (checking) return <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" /></div>;
  const selectedIds = Array.from(selected);

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Companies &amp; Employers</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}><Sparkles size={11} />Partner Directory</span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">Verify organizations, review posted roles, and manage employer account status.</p>
            </div>
            <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-black/12 self-start">
              {STATUS_OPTIONS.map((s) => (
                <button key={s} onClick={() => setStatusFilter(s)} className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition cursor-pointer ${statusFilter === s ? "bg-[#000000] text-[#FCFCFA]" : "text-black/60 hover:text-[#000000] hover:bg-[#FCFCFA]"}`}>{s}</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              ["Total Companies", metrics.total, "Registered accounts", null, <div key="b" className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}><Building2 size={20} /></div>],
              ["Verified Employers", metrics.verified, "Trusted hiring partners", BRAND_BLUE, <MiniSparkline key="v" values={[28, 44, 62, 78, 95]} color={BRAND_BLUE} />],
              ["Pending Verification", metrics.unverified, "Awaiting badge check", "#f59e0b", <MiniSparkline key="p" values={[50, 40, 65, 45, 35]} color="#f59e0b" />],
              ["Banned Accounts", metrics.banned, "Restricted access", "#e11d48", <MiniSparkline key="x" values={[18, 22, 15, 12, 10]} color="#e11d48" />],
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

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border" style={{ backgroundColor: "#3B82F60F", borderColor: "#3B82F638" }}>
              <p className="text-xs font-extrabold" style={{ color: BRAND_BLUE }}>{selected.size} compan{selected.size > 1 ? "ies" : "y"} selected</p>
              <div className="flex items-center gap-2">
                <button onClick={() => patchEmployers(selectedIds, { verified: true, banned: false })} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-[#3B82F6]/30 hover:bg-[#3B82F6]/10 disabled:opacity-50 cursor-pointer" style={{ color: BRAND_BLUE }}><ShieldCheck size={13} />Verify</button>
                <button onClick={() => patchEmployers(selectedIds, { banned: true }, `Ban ${selectedIds.length} employer(s)?`)} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"><Ban size={13} />Ban</button>
                <button onClick={() => deleteEmployers(selectedIds)} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"><Trash2 size={13} />Delete</button>
                <button onClick={() => setSelected(new Set())} disabled={bulkWorking} className="w-7 h-7 rounded-xl flex items-center justify-center text-black/50 hover:bg-white cursor-pointer"><X size={14} /></button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5"><h2 className="text-base sm:text-lg font-extrabold">Registered Employers</h2><span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-black/6 text-black/65 tabular-nums">{filtered.length}</span></div>
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company or email..." className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? <div className="p-12 text-center text-xs font-bold text-black/45">Loading employers…</div> : !filtered.length ? <div className="p-12 text-center text-xs font-bold text-black/45">No employers match your filters.</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                        <th className="px-4 py-3.5 w-10"><input type="checkbox" checked={allOnPageSelected} onChange={toggleSelectAll} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></th>
                        <SortHeader label="Company" field="company" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Jobs Posted" field="jobsPosted" {...{ sortField, sortDir, onSort: handleSort }} />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">Contact Email</th>
                        <SortHeader label="Status" field="status" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Joined Date" field="createdAt" {...{ sortField, sortDir, onSort: handleSort }} />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {pageRows.map((emp) => (
                        <tr key={emp.id} className="hover:bg-[#FCFCFA] transition-colors">
                          <td className="px-4 py-3.5"><input type="checkbox" checked={selected.has(emp.id)} onChange={() => toggleSelect(emp.id)} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">{(emp.company || "?").charAt(0).toUpperCase()}</div>
                              <div className="min-w-0"><p className="font-extrabold text-[13.5px] truncate">{emp.company || "Untitled"}</p><p className="text-[11px] font-medium text-black/45 truncate">{emp.website || "No website listed"}</p></div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5"><div className="flex items-center gap-2.5"><RadialScoreRing value={emp.jobsPosted} max={metrics.maxJobs} verified={emp.status === "Verified"} /><span className="text-[11px] font-bold text-black/45">{emp.jobsPosted === 1 ? "role" : "roles"}</span></div></td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-black/65">{emp.email || "—"}</td>
                          <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${STATUS_PILL[emp.status]}`}><span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[emp.status]}`} />{emp.status}</span></td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums">{formatDate(emp.createdAt)}</td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button onClick={() => setViewing(emp)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 cursor-pointer"><Eye size={12} />Inspect</button>
                              {emp.status === "Unverified" && <button onClick={() => patchEmployers([emp.id], { verified: true, banned: false })} className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl border cursor-pointer" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE, borderColor: "#3B82F633" }}><ShieldCheck size={12} />Verify</button>}
                              {emp.status === "Banned" ? (
                                <button onClick={() => patchEmployers([emp.id], { banned: false })} className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 cursor-pointer"><ShieldCheck size={12} />Unban</button>
                              ) : (
                                <button onClick={() => patchEmployers([emp.id], { banned: true }, "Ban this employer? They won't be able to post or manage jobs.")} title="Ban employer" className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 cursor-pointer"><Ban size={13} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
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

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4" onClick={() => setViewing(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl border border-black/15 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 bg-[#FCFCFA]">
              <h2 className="text-base font-extrabold">{viewing.company || "Untitled"}</h2>
              <button onClick={() => setViewing(null)} className="w-8 h-8 rounded-xl flex items-center justify-center text-black/55 hover:bg-black/5 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="px-6 py-5 max-h-[75vh] overflow-y-auto space-y-4">
              <div className="flex items-start gap-3.5 bg-[#FCFCFA] border border-black/10 rounded-2xl p-4">
                <div className="w-11 h-11 rounded-2xl bg-[#000000] text-[#FCFCFA] font-extrabold text-base flex items-center justify-center shrink-0">{(viewing.company || "?").charAt(0).toUpperCase()}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap"><p className="font-extrabold text-sm">{viewing.company || "—"}</p><span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full border ${STATUS_PILL[viewing.status]}`}>{viewing.status}</span></div>
                  {viewing.description && <p className="text-xs text-black/65 mt-1 leading-relaxed">{viewing.description}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <span className="flex items-center gap-1.5 text-black/65 font-semibold"><Mail size={13} style={{ color: BRAND_BLUE }} />{viewing.email || "—"}</span>
                <span className="flex items-center gap-1.5 text-black/65 font-semibold"><Globe size={13} style={{ color: BRAND_BLUE }} />{viewing.website ? <a href={`https://${viewing.website}`} target="_blank" rel="noopener noreferrer" className="font-extrabold hover:underline" style={{ color: BRAND_BLUE }}>{viewing.website}</a> : "—"}</span>
                <span className="flex items-center gap-1.5 text-black/65 font-semibold"><Calendar size={13} style={{ color: BRAND_BLUE }} />Joined {formatDate(viewing.createdAt)}</span>
              </div>
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45 mb-2.5">Posted Jobs ({viewing.jobsList?.length || 0})</p>
                {viewing.jobsList?.length ? (
                  <div className="space-y-2">
                    {viewing.jobsList.map((job) => (
                      <div key={job.id} className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#FCFCFA] px-4 py-3">
                        <div><p className="font-extrabold text-xs">{job.title || "Untitled"}</p><p className="text-[11px] font-medium text-black/50 mt-0.5">{formatDate(job.createdAt)} · {job.applicants || 0} applicants</p></div>
                        <span className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${JOB_STATUS_PILL[job.status] || "bg-black/5 text-black/65 border-black/10"}`}>{job.status || "—"}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-xs font-medium text-black/45">No jobs posted yet.</p>}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-black/10 bg-[#FCFCFA]">
              {viewing.status === "Unverified" && <button onClick={() => patchEmployers([viewing.id], { verified: true, banned: false })} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-white cursor-pointer" style={{ backgroundColor: BRAND_BLUE }}><ShieldCheck size={14} />Verify company</button>}
              {viewing.status === "Banned" ? (
                <button onClick={() => patchEmployers([viewing.id], { banned: false })} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"><ShieldCheck size={14} />Unban</button>
              ) : (
                <button onClick={() => patchEmployers([viewing.id], { banned: true }, "Ban this employer? They won't be able to post or manage jobs.")} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"><Ban size={14} />Ban employer</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}