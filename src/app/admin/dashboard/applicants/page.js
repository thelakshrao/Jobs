"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { signOut } from "firebase/auth";
import AdminSidebar, { getStoredSidebarCollapsed, TOGGLE_EVENT } from "@/adminComponents/AdminSidebar";
import { Country } from "country-state-city";
import {
  Search, ChevronUp, ChevronDown, ChevronsUpDown, Eye, Ban, ShieldCheck,
  ChevronLeft, ChevronRight, X, Mail, ExternalLink, Users, Sparkles, MapPin, SlidersHorizontal,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const PAGE_SIZE = 8;
const STATUS_PILL = { Active: "bg-emerald-50 text-emerald-700 border-emerald-200/80", Blocked: "bg-rose-50 text-rose-600 border-rose-200/80" };
const STATUS_DOT = { Active: "bg-emerald-500", Blocked: "bg-rose-500" };
const STATUS_OPTIONS = ["All Status", "Active", "Blocked"];
const APP_STATUS_PILL = {
  Applied: "bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200/80",
  Shortlisted: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  Hired: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  Rejected: "bg-rose-50 text-rose-600 border-rose-200/80",
};
const ALL_COUNTRIES = Country.getAllCountries().map((c) => c.name);

const EXP_FILTERS = [
  { label: "Any Experience", type: null, min: 0, max: Infinity },
  { label: "Fresher", type: "Fresher", min: 0, max: Infinity },
  ...Array.from({ length: 10 }, (_, i) => ({ label: `Professional · ${i}-${i + 1} yrs`, type: "Professional Experience", min: i, max: i + 1 })),
  { label: "Professional · 10+ yrs", type: "Professional Experience", min: 10, max: Infinity },
  { label: "Freelance/Part-time · 0-1 yrs", type: "Freelance/Part-time Experience", min: 0, max: 1 },
  { label: "Freelance/Part-time · 1-2 yrs", type: "Freelance/Part-time Experience", min: 1, max: 2 },
  { label: "Freelance/Part-time · 2-3 yrs", type: "Freelance/Part-time Experience", min: 2, max: 3 },
];

const toDate = (v) => { const d = typeof v?.toDate === "function" ? v.toDate() : new Date(v); return isNaN(d.getTime()) ? null : d; };
const formatDate = (v) => toDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) || "—";
const dateMs = (v) => toDate(v)?.getTime() || 0;
const initials = (n) => { const p = (n || "").trim().split(/\s+/).filter(Boolean); return !p.length ? "?" : p.length === 1 ? p[0].slice(0, 2).toUpperCase() : (p[0][0] + p.at(-1)[0]).toUpperCase(); };
const guessCountry = (loc) => ALL_COUNTRIES.find((n) => n.toLowerCase() === (loc || "").trim().toLowerCase()) || "";
const parseYrs = (s) => parseFloat(String(s || "").match(/(\d+(\.\d+)?)/)?.[1] || "0");
const countMap = (items) => { const m = new Map(); items.forEach((x) => x && m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };

const MiniSparkline = ({ values = [20, 42, 65, 84, 100], color = BRAND_BLUE }) => {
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

const RadialAppRing = ({ count = 0, max = 10 }) => {
  const r = 15, c = 2 * Math.PI * r, pct = Math.min(100, Math.round((count / Math.max(max, 1)) * 100));
  return (
    <div className="relative w-10 h-10 inline-flex items-center justify-center shrink-0">
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 38 38">
        <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="3" />
        <circle cx="19" cy="19" r={r} fill="none" stroke={count > 0 ? BRAND_BLUE : "transparent"} strokeWidth="3" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} strokeLinecap="round" />
      </svg>
      <span className="absolute text-[11px] font-extrabold tabular-nums">{count}</span>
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

export default function AdminApplicantsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [applicants, setApplicants] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [expFilter, setExpFilter] = useState("Any Experience");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [locCountry, setLocCountry] = useState("");
  const [locState, setLocState] = useState("");
  const [locCity, setLocCity] = useState("");
  const [showLoc, setShowLoc] = useState(false);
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
    api("/api/admin/applicants")
      .then((res) => { setApplicants(res.applicants || []); setApplications(res.applications || []); })
      .catch((err) => console.error("Error loading applicants:", err))
      .finally(() => setLoading(false));
  }, [checking]);

  const rows = useMemo(() => {
    const appMap = new Map();
    applications.forEach((a) => {
      const k = a.applicantUid || a.applicantId;
      if (!k) return;
      if (!appMap.has(k)) appMap.set(k, []);
      appMap.get(k).push(a);
    });
    return applicants.map((a) => {
      const apps = appMap.get(a.uid || a.id) || [];
      const looking = Array.isArray(a.about?.lookingForRoles) ? a.about.lookingForRoles : [];
      const fbRole = a.title || a.about?.currentRole || a.about?.freelanceRole;
      const country = a.country || guessCountry(a.location);
      const city = a.city || (a.location && !guessCountry(a.location) ? a.location.trim() : "");
      return {
        ...a,
        displayName: a.name || [a.firstName, a.lastName].filter(Boolean).join(" ") || "Unnamed",
        status: a.blocked ? "Blocked" : "Active",
        applicationsCount: apps.length,
        applicationsList: apps,
        profileSlug: a.username || a.email?.split("@")[0] || a.uid || a.id,
        country, state: a.state || "", city,
        roles: looking.length ? looking : fbRole ? [fbRole] : [],
        experienceType: a.about?.isFresher ? (a.about?.hasFreelanceExp ? "Freelance/Part-time Experience" : "Fresher") : "Professional Experience",
        experienceYears: a.about?.isFresher ? (a.about?.hasFreelanceExp ? parseYrs(a.about.freelanceExperience) : 0) : parseYrs(a.about?.experience),
      };
    });
  }, [applicants, applications]);

  const metrics = useMemo(() => ({
    total: rows.length,
    active: rows.filter((a) => a.status === "Active").length,
    blocked: rows.filter((a) => a.status === "Blocked").length,
    totalApps: applications.length,
    maxApps: Math.max(...rows.map((a) => a.applicationsCount || 0), 5),
  }), [rows, applications]);

  const countryOptions = useMemo(() => countMap(rows.map((r) => r.country)), [rows]);
  const roleOptions = useMemo(() => countMap(rows.flatMap((r) => r.roles)), [rows]);
  const stateOptions = useMemo(() => countMap(rows.filter((r) => !locCountry || r.country === locCountry).map((r) => r.state)), [rows, locCountry]);
  const cityOptions = useMemo(() => countMap(rows.filter((r) => (!locCountry || r.country === locCountry) && (!locState || r.state === locState)).map((r) => r.city)), [rows, locCountry, locState]);
  const activeLocCount = [locCountry, locState, locCity].filter(Boolean).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const exp = expFilter !== "Any Experience" ? EXP_FILTERS.find((o) => o.label === expFilter) : null;
    return rows
      .filter((a) =>
        (!q || a.displayName.toLowerCase().includes(q) || (a.email || "").toLowerCase().includes(q)) &&
        (statusFilter === "All Status" || a.status === statusFilter) &&
        (!exp || (exp.type === "Fresher" ? a.experienceType === "Fresher" : a.experienceType === exp.type && a.experienceYears >= exp.min && a.experienceYears < exp.max)) &&
        (roleFilter === "All Roles" || a.roles.includes(roleFilter)) &&
        (!locCountry || a.country === locCountry) && (!locState || a.state === locState) && (!locCity || a.city === locCity)
      )
      .sort((a, b) => {
        const cmp = sortField === "name" ? a.displayName.localeCompare(b.displayName) : sortField === "applicationsCount" ? a.applicationsCount - b.applicationsCount : sortField === "status" ? a.status.localeCompare(b.status) : dateMs(a.createdAt) - dateMs(b.createdAt);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [rows, search, statusFilter, roleFilter, expFilter, locCountry, locState, locCity, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [search, statusFilter, roleFilter, expFilter, locCountry, locState, locCity]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [totalPages, page]);

  const handleSort = (f) => sortField === f ? setSortDir((d) => (d === "asc" ? "desc" : "asc")) : (setSortField(f), setSortDir("asc"));
  const toggleSelect = (id) => setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((a) => selected.has(a.id));
  const toggleSelectAll = () => setSelected((p) => { const n = new Set(p); pageRows.forEach((a) => allOnPageSelected ? n.delete(a.id) : n.add(a.id)); return n; });

  const mutateBlocked = async (ids, blocked) => {
    if (blocked && !window.confirm(ids.length > 1 ? `Block ${ids.length} applicant(s)?` : "Block this applicant? They won't be able to apply to jobs.")) return;
    setBulkWorking(true);
    try {
      await api("/api/admin/applicants", { method: "PATCH", body: JSON.stringify({ ids, blocked }) });
      const idSet = new Set(ids);
      setApplicants((prev) => prev.map((a) => (idSet.has(a.id) ? { ...a, blocked } : a)));
      if (ids.length > 1) setSelected(new Set());
      if (viewing && idSet.has(viewing.id)) setViewing((v) => v ? { ...v, blocked, status: blocked ? "Blocked" : "Active" } : v);
    } finally { setBulkWorking(false); }
  };

  if (checking) return <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" /></div>;
  const selectedIds = Array.from(selected);
  const hasFilters = search.trim() || statusFilter !== "All Status" || roleFilter !== "All Roles" || expFilter !== "Any Experience" || activeLocCount > 0;

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Applicants &amp; Talent Pool</h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}><Sparkles size={11} />Candidate Directory</span>
            </div>
            <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">Filter candidates by role, experience, and location, or inspect their public profiles and applications.</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              ["Total Applicants", metrics.total, "Registered talent", null, <div key="u" className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}><Users size={20} /></div>],
              ["Active Profiles", metrics.active, "Eligible to apply", "#10b981", <MiniSparkline key="a" values={[32, 54, 68, 86, 100]} color="#10b981" />],
              ["Total Applications", metrics.totalApps, "Submitted across portal", BRAND_BLUE, <MiniSparkline key="t" values={[24, 48, 52, 79, 95]} color={BRAND_BLUE} />],
              ["Blocked Users", metrics.blocked, "Suspended accounts", "#e11d48", <MiniSparkline key="b" values={[18, 15, 22, 12, 10]} color="#e11d48" />],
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
              <div className="flex items-center gap-2 text-xs font-extrabold text-black/60"><SlidersHorizontal size={13} style={{ color: BRAND_BLUE }} /><span>Filter Talent Pool</span></div>
              {hasFilters && <button onClick={() => { setSearch(""); setStatusFilter("All Status"); setRoleFilter("All Roles"); setExpFilter("Any Experience"); setLocCountry(""); setLocState(""); setLocCity(""); }} className="text-xs font-extrabold hover:underline cursor-pointer" style={{ color: BRAND_BLUE }}>Reset all filters</button>}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-[#3B82F6] cursor-pointer">{STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select>
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-[#3B82F6] cursor-pointer">
                <option value="All Roles">All Roles ({rows.length})</option>
                {roleOptions.map(([r, c]) => <option key={r} value={r}>{r} ({c})</option>)}
              </select>
              <select value={expFilter} onChange={(e) => setExpFilter(e.target.value)} className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-[#3B82F6] cursor-pointer">{EXP_FILTERS.map((o) => <option key={o.label}>{o.label}</option>)}</select>
              <div className="relative">
                <button onClick={() => setShowLoc((v) => !v)} className="inline-flex items-center gap-1.5 bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold hover:border-[#3B82F6] cursor-pointer whitespace-nowrap">
                  <MapPin size={13} style={{ color: BRAND_BLUE }} />Location
                  {activeLocCount > 0 && <span className="text-[10px] font-extrabold text-white rounded-full w-4 h-4 flex items-center justify-center" style={{ backgroundColor: BRAND_BLUE }}>{activeLocCount}</span>}
                </button>
                {showLoc && (
                  <div className="absolute left-0 sm:right-0 sm:left-auto z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-black/15 shadow-xl p-4 flex flex-col gap-3" onMouseLeave={() => setShowLoc(false)}>
                    <select value={locCountry} onChange={(e) => { setLocCountry(e.target.value); setLocState(""); setLocCity(""); }} className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer">
                      <option value="">All Countries ({rows.length})</option>
                      {countryOptions.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
                    </select>
                    {stateOptions.length > 0 && (
                      <select value={locState} onChange={(e) => { setLocState(e.target.value); setLocCity(""); }} className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer">
                        <option value="">All States</option>
                        {stateOptions.map(([s, n]) => <option key={s} value={s}>{s} ({n})</option>)}
                      </select>
                    )}
                    <select value={locCity} onChange={(e) => setLocCity(e.target.value)} className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer">
                      <option value="">All Cities</option>
                      {cityOptions.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
                    </select>
                    {activeLocCount > 0 && <button onClick={() => { setLocCountry(""); setLocState(""); setLocCity(""); }} className="text-xs font-extrabold text-rose-600 self-start cursor-pointer">Clear location filter</button>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border" style={{ backgroundColor: "#3B82F60F", borderColor: "#3B82F638" }}>
              <p className="text-xs font-extrabold" style={{ color: BRAND_BLUE }}>{selected.size} applicant{selected.size > 1 ? "s" : ""} selected</p>
              <div className="flex items-center gap-2">
                <button onClick={() => mutateBlocked(selectedIds, false)} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"><ShieldCheck size={13} />Unblock</button>
                <button onClick={() => mutateBlocked(selectedIds, true)} disabled={bulkWorking} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"><Ban size={13} />Block</button>
                <button onClick={() => setSelected(new Set())} disabled={bulkWorking} className="w-7 h-7 rounded-xl flex items-center justify-center text-black/50 hover:bg-white cursor-pointer"><X size={14} /></button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5"><h2 className="text-base sm:text-lg font-extrabold">Registered Applicants</h2><span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-black/6 text-black/65 tabular-nums">{filtered.length}</span></div>
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email..." className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? <div className="p-12 text-center text-xs font-bold text-black/45">Loading applicants…</div> : !filtered.length ? <div className="p-12 text-center text-xs font-bold text-black/45">No applicants match your filters.</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                        <th className="px-4 py-3.5 w-10"><input type="checkbox" checked={allOnPageSelected} onChange={toggleSelectAll} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></th>
                        <SortHeader label="Applicant" field="name" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Applications" field="applicationsCount" {...{ sortField, sortDir, onSort: handleSort }} />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">Role &amp; Location</th>
                        <SortHeader label="Status" field="status" {...{ sortField, sortDir, onSort: handleSort }} />
                        <SortHeader label="Joined Date" field="createdAt" {...{ sortField, sortDir, onSort: handleSort }} />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {pageRows.map((a) => (
                        <tr key={a.id} className="hover:bg-[#FCFCFA] transition-colors">
                          <td className="px-4 py-3.5"><input type="checkbox" checked={selected.has(a.id)} onChange={() => toggleSelect(a.id)} className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer" /></td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">{initials(a.displayName)}</div>
                              <div className="min-w-0"><p className="font-extrabold text-[13.5px] truncate">{a.displayName}</p><p className="text-[11px] font-medium text-black/45 truncate">{a.email || "—"}</p></div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5"><div className="flex items-center gap-2.5"><RadialAppRing count={a.applicationsCount} max={metrics.maxApps} /><span className="text-[11px] font-bold text-black/45">{a.applicationsCount === 1 ? "app" : "apps"}</span></div></td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {a.roles[0] ? <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}>{a.roles[0]}</span> : <span className="text-xs text-black/40">—</span>}
                              {(a.city || a.country) && <span className="text-[11px] font-semibold text-black/50">{[a.city, a.country].filter(Boolean).join(", ")}</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${STATUS_PILL[a.status]}`}><span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[a.status]}`} />{a.status}</span></td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums">{formatDate(a.createdAt)}</td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button onClick={() => setViewing(a)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 cursor-pointer"><Eye size={12} />Inspect</button>
                              <a href={`/dashboard/${a.profileSlug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl border" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE, borderColor: "#3B82F633" }}><ExternalLink size={12} />Profile</a>
                              {a.status === "Blocked" ? (
                                <button onClick={() => mutateBlocked([a.id], false)} className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 cursor-pointer"><ShieldCheck size={12} />Unblock</button>
                              ) : (
                                <button onClick={() => mutateBlocked([a.id], true)} title="Block applicant" className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 cursor-pointer"><Ban size={13} /></button>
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
                    {Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1).reduce((acc, p, i, arr) => (i > 0 && p - arr[i - 1] > 1 && acc.push("…"), acc.push(p), acc), []).map((p, i) => p === "…" ? <span key={`ellipsis-${i}`} className="w-8 h-8 flex items-center justify-center text-black/40 text-xs font-extrabold">…</span> : <button key={`page-${p}-${i}`} onClick={() => setPage(p)} className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold cursor-pointer ${p === page ? "bg-[#000000] text-[#FCFCFA]" : "bg-white text-black/65 border border-black/12 hover:border-[#000000]"}`}>{p}</button>)}
                    <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="w-8 h-8 rounded-xl flex items-center justify-center bg-white border border-black/12 text-black/60 disabled:opacity-40 hover:border-[#000000] cursor-pointer"><ChevronRight size={14} /></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4 py-8" onClick={() => setViewing(null)}>
          <div className="bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-black/10 bg-[#FCFCFA] flex items-center justify-between shrink-0">
              <h2 className="text-base font-extrabold">{viewing.displayName}&apos;s Applications</h2>
              <div className="flex items-center gap-2">
                <a href={`/dashboard/${viewing.profileSlug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border" style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE, borderColor: "#3B82F633" }}><ExternalLink size={12} />View profile</a>
                <button onClick={() => setViewing(null)} className="w-8 h-8 rounded-xl flex items-center justify-center text-black/55 hover:bg-black/5 cursor-pointer"><X size={16} /></button>
              </div>
            </div>
            <div className="px-6 py-5 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#FCFCFA] px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#000000] text-[#FCFCFA] font-extrabold text-sm flex items-center justify-center shrink-0">{initials(viewing.displayName)}</div>
                  <div className="min-w-0"><p className="font-extrabold text-sm truncate">{viewing.displayName}</p><p className="text-xs font-medium text-black/55 flex items-center gap-1.5 truncate mt-0.5"><Mail size={12} style={{ color: BRAND_BLUE }} />{viewing.email || "—"}</p></div>
                </div>
                <span className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border shrink-0 ${STATUS_PILL[viewing.status]}`}>{viewing.status}</span>
              </div>
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45 mb-2.5">Applications ({viewing.applicationsList?.length || 0})</p>
                {viewing.applicationsList?.length ? (
                  <div className="space-y-2">
                    {viewing.applicationsList.map((app) => (
                      <div key={app.id} className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#FCFCFA] px-4 py-3">
                        <div><p className="font-extrabold text-xs">{app.jobTitle || "Untitled role"}</p><p className="text-[11px] font-medium text-black/50 mt-0.5">{app.companyName || "—"} · {formatDate(app.appliedAt)}</p></div>
                        <span className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${APP_STATUS_PILL[app.status] || "bg-black/5 text-black/65 border-black/10"}`}>{app.status || "Applied"}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-xs font-medium text-black/45">No applications yet.</p>}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-black/10 bg-[#FCFCFA] shrink-0">
              {viewing.status === "Blocked" ? (
                <button onClick={() => mutateBlocked([viewing.id], false)} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"><ShieldCheck size={14} />Unblock applicant</button>
              ) : (
                <button onClick={() => mutateBlocked([viewing.id], true)} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"><Ban size={14} />Block applicant</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}