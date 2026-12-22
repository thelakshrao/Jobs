"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { signOut } from "firebase/auth";
import AdminSidebar, { getStoredSidebarCollapsed, TOGGLE_EVENT } from "@/adminComponents/AdminSidebar";
import { Download, FileDown, Sparkles, TrendingUp, Briefcase, Users, CheckCircle2 } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";
import { AreaChart, Area, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const BRAND_BLUE = "#3B82F6", COLOR_HIRED = "#10b981", COLOR_REJECTED = "#f43f5e", COLOR_APPLIED = "#000000";
const STATUS_ALIASES = { hired: ["hired"], inProcess: ["in hiring process", "in process", "interviewing", "interviewed", "processing"], rejected: ["reject", "rejected", "not a fit"] };
const STAGE_TS = { hired: "hiredAt", inProcess: "interviewingAt", rejected: "rejectedAt" };

const toDate = (v) => { const d = typeof v?.toDate === "function" ? v.toDate() : new Date(v); return isNaN(d.getTime()) ? null : d; };
const monthKeyOf = (v) => { const d = toDate(v); return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` : null; };
const matchesStatus = (a, g) => STATUS_ALIASES[g].includes((a.status || "").trim().toLowerCase());
const lastNMonths = (n = 7) => Array.from({ length: n }, (_, i) => {
  const now = new Date(), d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
  return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("en-US", { month: "short" }) };
});

const exportCsv = (filename, rows) => {
  if (!rows?.length) return;
  const h = Object.keys(rows[0]);
  const csv = [h.join(","), ...rows.map((r) => h.map((k) => JSON.stringify(r[k] ?? "")).join(","))].join("\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" })), download: filename });
  a.click(); URL.revokeObjectURL(a.href);
};

const ChartTooltip = ({ active, payload, label, series }) => !active || !payload?.length ? null : (
  <div className="bg-white rounded-2xl shadow-xl border border-black/12 px-4 py-3">
    <p className="text-xs font-extrabold mb-1.5">{label}</p>
    <div className="space-y-1">
      {series.map((s) => {
        const item = payload.find((p) => p.dataKey === s.key);
        return item ? <p key={s.key} className="text-xs text-black/60 font-semibold flex items-center gap-2"><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />{s.label}: <span className="font-extrabold text-[#000000]">{item.value}</span></p> : null;
      })}
    </div>
  </div>
);

const ChartCard = ({ title, subtitle, onExport, children }) => (
  <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6">
    <div className="flex items-start justify-between gap-3 mb-5">
      <div><h2 className="text-base font-extrabold">{title}</h2>{subtitle && <p className="text-xs font-medium text-black/50 mt-0.5">{subtitle}</p>}</div>
      {onExport && <button onClick={onExport} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-1.5 rounded-xl bg-[#FCFCFA] border border-black/12 text-black/70 hover:text-[#000000] hover:border-[#000000] cursor-pointer"><Download size={12} />Export CSV</button>}
    </div>
    {children}
  </div>
);

export default function AdminReportsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [exportingPdf, setExportingPdf] = useState(false);
  const reportRef = useRef(null);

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
    api("/api/admin/reports")
      .then((res) => { setApplications(res.applications || []); setJobs(res.jobs || []); })
      .catch((err) => console.error("Error loading report data:", err))
      .finally(() => setLoading(false));
  }, [checking]);

  const pipeline = useMemo(() => {
    const total = applications.length;
    const hired = applications.filter((a) => matchesStatus(a, "hired")).length;
    const inProcess = applications.filter((a) => matchesStatus(a, "inProcess")).length;
    const rejected = applications.filter((a) => matchesStatus(a, "rejected")).length;
    const newApplied = Math.max(0, total - hired - inProcess - rejected);
    const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
    return {
      total, hired, hireRate: pct(hired), openJobs: jobs.filter((j) => ["Open", "Active"].includes(j.status)).length,
      segments: [
        { name: "In Hiring Process", value: inProcess, pct: pct(inProcess), color: BRAND_BLUE },
        { name: "Hired", value: hired, pct: pct(hired), color: COLOR_HIRED },
        { name: "New / Applied", value: newApplied, pct: pct(newApplied), color: COLOR_APPLIED },
        { name: "Rejected", value: rejected, pct: pct(rejected), color: COLOR_REJECTED },
      ],
    };
  }, [applications, jobs]);

  const appsOverTime = useMemo(() => lastNMonths().map((m) => ({ month: m.label, applications: applications.filter((a) => monthKeyOf(a.appliedAt) === m.key).length })), [applications]);
  const hiringTrends = useMemo(() => lastNMonths().map((m) => ({
    month: m.label,
    ...Object.fromEntries(["hired", "inProcess", "rejected"].map((g) => [g, applications.filter((a) => matchesStatus(a, g) && monthKeyOf(a[STAGE_TS[g]] || a.statusUpdatedAt || a.appliedAt) === m.key).length])),
  })), [applications]);

  const appsPerJob = useMemo(() => {
    const m = new Map();
    applications.forEach((a) => { const t = a.jobTitle || "Untitled"; m.set(t, (m.get(t) || 0) + 1); });
    return [...m.entries()].map(([title, count]) => ({ title, applications: count })).sort((a, b) => b.applications - a.applications).slice(0, 7);
  }, [applications]);

  const topEmployers = useMemo(() => {
    const jm = new Map(), am = new Map();
    jobs.forEach((j) => { const k = j.employerUid || j.companyName || "unknown"; jm.set(k, { companyName: j.companyName || "—", jobsPosted: (jm.get(k)?.jobsPosted || 0) + 1 }); });
    applications.forEach((a) => { const k = a.employerUid || a.companyName || "unknown"; const r = am.get(k) || { total: 0, hired: 0 }; r.total += 1; if (matchesStatus(a, "hired")) r.hired += 1; am.set(k, r); });
    return [...jm.entries()].map(([k, i]) => { const r = am.get(k) || { total: 0, hired: 0 }; return { key: k, ...i, totalApplications: r.total, hireRate: r.total ? Math.round((r.hired / r.total) * 100) : 0 }; }).sort((a, b) => b.totalApplications - a.totalApplications).slice(0, 5);
  }, [jobs, applications]);

  const handlePdfExport = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2, backgroundColor: "#FCFCFA", useCORS: true });
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const w = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), h = (canvas.height * w) / canvas.width;
      const img = canvas.toDataURL("image/png");
      let left = h, pos = 0;
      pdf.addImage(img, "PNG", 0, pos, w, h); left -= ph;
      while (left > 0) { pos = left - h; pdf.addPage(); pdf.addImage(img, "PNG", 0, pos, w, h); left -= ph; }
      pdf.save(`reports-${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally { setExportingPdf(false); }
  };

  if (checking) return <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" /></div>;
  const activeDonut = pipeline.total > 0 ? pipeline.segments.filter((s) => s.value > 0) : [{ name: "No Data", value: 1, color: "rgba(0,0,0,0.08)" }];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Reports &amp; Analytics</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}><Sparkles size={11} />{new Date().toLocaleString("en-US", { month: "long", year: "numeric" })}</span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">Real-time recruitment velocity, funnel conversion, and employer activity metrics.</p>
            </div>
            <button onClick={handlePdfExport} disabled={loading || exportingPdf} className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] hover:bg-black/85 disabled:opacity-50 cursor-pointer self-start"><FileDown size={14} style={{ color: BRAND_BLUE }} />{exportingPdf ? "Preparing PDF…" : "Export All (PDF)"}</button>
          </div>

          {loading ? <div className="bg-white rounded-2xl border border-black/12 p-12 text-center text-xs font-bold text-black/45">Loading analytics…</div> : (
            <div className="space-y-5" ref={reportRef}>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  ["Total Applications", pipeline.total, "All-time submissions", null, <Users key="u" size={20} />, "#3B82F614", BRAND_BLUE],
                  ["Total Hired", pipeline.hired, "Successful placements", "#10b981", <CheckCircle2 key="c" size={20} />, "#ecfdf5", "#059669"],
                  ["Overall Hire Rate", `${pipeline.hireRate}%`, "Conversion efficiency", BRAND_BLUE, <TrendingUp key="t" size={20} />, "#3B82F614", BRAND_BLUE],
                  ["Active Jobs", pipeline.openJobs, `Of ${jobs.length} total listings`, null, <Briefcase key="b" size={20} />, "rgba(0,0,0,0.05)", "#000000"],
                ].map(([label, val, sub, subCol, icon, bg, fg]) => (
                  <div key={label} className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div><p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">{label}</p><p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1.5">{val}</p><p className="text-[11px] font-semibold mt-1" style={{ color: subCol || "rgba(0,0,0,0.45)" }}>{sub}</p></div>
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: bg, color: fg }}>{icon}</div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div><h2 className="text-base font-extrabold">Recruitment Funnel Distribution</h2><p className="text-xs font-medium text-black/50 mt-0.5">Proportional breakdown across every candidate stage</p></div>
                  <span className="text-xs font-extrabold text-black/55 tabular-nums">{pipeline.total} Total Candidates</span>
                </div>
                <div className="w-full h-3 rounded-full bg-black/6 overflow-hidden flex gap-1 p-0.5 mb-4">
                  {pipeline.total > 0 ? pipeline.segments.filter((s) => s.value > 0).map((s) => <div key={s.name} className="h-full rounded-full" style={{ width: `${Math.max(4, s.pct)}%`, backgroundColor: s.color }} />) : <div className="w-full h-full rounded-full bg-black/10" />}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {pipeline.segments.map((s) => (
                    <div key={s.name} className="flex items-center justify-between rounded-xl bg-[#FCFCFA] border border-black/8 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 min-w-0"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} /><span className="text-xs font-bold text-black/70 truncate">{s.name}</span></div>
                      <span className="text-xs font-extrabold tabular-nums ml-2">{s.value} <span className="text-black/40 font-bold">({s.pct}%)</span></span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7">
                  <ChartCard title="Applications Over Time" subtitle="Monthly submission volume across the last 7 months" onExport={() => exportCsv("applications-over-time.csv", appsOverTime)}>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={appsOverTime}>
                          <defs><linearGradient id="appsBlueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={BRAND_BLUE} stopOpacity={0.22} /><stop offset="95%" stopColor={BRAND_BLUE} stopOpacity={0} /></linearGradient></defs>
                          <CartesianGrid strokeDasharray="4 4" stroke="rgba(0,0,0,0.07)" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={{ stroke: "rgba(0,0,0,0.1)" }} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={false} tickLine={false} />
                          <Tooltip content={(p) => <ChartTooltip {...p} series={[{ key: "applications", label: "Applications", color: BRAND_BLUE }]} />} />
                          <Area type="monotone" dataKey="applications" stroke={BRAND_BLUE} strokeWidth={2.5} fill="url(#appsBlueFill)" dot={{ r: 4, fill: BRAND_BLUE }} activeDot={{ r: 6 }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </ChartCard>
                </div>
                <div className="lg:col-span-5">
                  <ChartCard title="Pipeline Stage Mix" subtitle="Share of candidates by outcome" onExport={() => exportCsv("pipeline-stage-mix.csv", pipeline.segments.map((s) => ({ stage: s.name, candidates: s.value, sharePercent: s.pct })))}>
                    <div className="h-72 flex flex-col justify-between">
                      <div className="relative h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart><Pie data={activeDonut} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={56} outerRadius={80} paddingAngle={3} stroke="none">{activeDonut.map((e, i) => <Cell key={i} fill={e.color} />)}</Pie><Tooltip formatter={(v, n) => [`${v} candidates`, n]} /></PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><span className="text-2xl font-extrabold tabular-nums">{pipeline.total}</span><span className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45">Total Apps</span></div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-black/8">
                        {pipeline.segments.map((s) => <div key={s.name} className="flex items-center justify-between text-xs"><span className="flex items-center gap-1.5 font-bold text-black/65 truncate"><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} /><span className="truncate">{s.name}</span></span><span className="font-extrabold tabular-nums ml-1">{s.pct}%</span></div>)}
                      </div>
                    </div>
                  </ChartCard>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <ChartCard title="Hiring Trends" subtitle="Monthly outcomes across active pipeline stages" onExport={() => exportCsv("hiring-trends.csv", hiringTrends)}>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={hiringTrends}>
                        <CartesianGrid strokeDasharray="4 4" stroke="rgba(0,0,0,0.07)" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={{ stroke: "rgba(0,0,0,0.1)" }} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={false} tickLine={false} />
                        <Tooltip content={(p) => <ChartTooltip {...p} series={[{ key: "inProcess", label: "In Hiring Process", color: BRAND_BLUE }, { key: "hired", label: "Hired", color: COLOR_HIRED }, { key: "rejected", label: "Rejected", color: COLOR_REJECTED }]} />} />
                        <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(v) => <span className="text-xs font-bold text-black/60">{v === "hired" ? "Hired" : v === "inProcess" ? "In Hiring Process" : "Rejected"}</span>} />
                        <Line type="monotone" dataKey="inProcess" stroke={BRAND_BLUE} strokeWidth={2.5} dot={{ r: 4, fill: BRAND_BLUE }} />
                        <Line type="monotone" dataKey="hired" stroke={COLOR_HIRED} strokeWidth={2.5} dot={{ r: 4, fill: COLOR_HIRED }} />
                        <Line type="monotone" dataKey="rejected" stroke={COLOR_REJECTED} strokeWidth={2.5} dot={{ r: 4, fill: COLOR_REJECTED }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
                <ChartCard title="Applications Per Job" subtitle="Top 7 roles ranked by candidate demand" onExport={() => exportCsv("applications-per-job.csv", appsPerJob)}>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={appsPerJob}>
                        <CartesianGrid strokeDasharray="4 4" stroke="rgba(0,0,0,0.07)" />
                        <XAxis dataKey="title" tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={{ stroke: "rgba(0,0,0,0.1)" }} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }} axisLine={false} tickLine={false} />
                        <Tooltip cursor={{ fill: "rgba(59,130,246,0.06)" }} content={(p) => <ChartTooltip {...p} series={[{ key: "applications", label: "Applications", color: BRAND_BLUE }]} />} />
                        <Bar dataKey="applications" fill="#000000" radius={[8, 8, 0, 0]} maxBarSize={44} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>

              <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-black/10">
                  <div><h2 className="text-base font-extrabold">Top Employers by Activity</h2><p className="text-xs font-medium text-black/50 mt-0.5">Leading companies ranked by candidate volume and hire conversion</p></div>
                  <button onClick={() => exportCsv("top-employers.csv", topEmployers)} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-1.5 rounded-xl bg-[#FCFCFA] border border-black/12 text-black/70 hover:text-[#000000] hover:border-[#000000] cursor-pointer"><Download size={12} />Export CSV</button>
                </div>
                {!topEmployers.length ? <div className="p-10 text-center text-xs font-bold text-black/45">No employer activity yet.</div> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left border-b border-black/10 bg-[#FCFCFA]">{["Rank", "Company", "Jobs Posted", "Total Applications", "Hire Rate"].map((h) => <th key={h} className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-black/8">
                        {topEmployers.map((e, i) => (
                          <tr key={e.key} className="hover:bg-[#FCFCFA] transition-colors">
                            <td className="px-6 py-3.5"><span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums" style={{ backgroundColor: i === 0 ? "#3B82F61A" : "rgba(0,0,0,0.06)", color: i === 0 ? BRAND_BLUE : "#000000" }}>{i + 1}</span></td>
                            <td className="px-6 py-3.5"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-xl bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">{(e.companyName || "?").charAt(0).toUpperCase()}</div><span className="font-extrabold text-[13.5px]">{e.companyName}</span></div></td>
                            <td className="px-6 py-3.5 text-xs font-bold text-black/65 tabular-nums">{e.jobsPosted}</td>
                            <td className="px-6 py-3.5 text-xs font-bold text-black/65 tabular-nums">{e.totalApplications}</td>
                            <td className="px-6 py-3.5"><span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 tabular-nums"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{e.hireRate}%</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}