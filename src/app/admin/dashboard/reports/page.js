"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";
import {
  Download,
  FileDown,
  Sparkles,
  TrendingUp,
  Briefcase,
  Users,
  CheckCircle2,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const BRAND_BLUE = "#3B82F6";
const COLOR_HIRED = "#10b981";
const COLOR_INTERVIEWED = "#3B82F6";
const COLOR_REJECTED = "#f43f5e";
const COLOR_APPLIED = "#000000";
const MONTHS_WINDOW = 7;

function toDate(dateInput) {
  const date =
    typeof dateInput?.toDate === "function"
      ? dateInput.toDate()
      : new Date(dateInput);
  return isNaN(date.getTime()) ? null : date;
}

function lastNMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en-US", { month: "short" }),
    });
  }
  return out;
}

function monthKeyOf(dateInput) {
  const date = toDate(dateInput);
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const STATUS_ALIASES = {
  hired: ["hired"],
  inProcess: [
    "in hiring process",
    "in process",
    "interviewing",
    "interviewed",
    "processing",
  ],
  rejected: ["reject", "rejected", "not a fit"],
};

function matchesStatus(app, group) {
  const value = (app.status || "").trim().toLowerCase();
  return STATUS_ALIASES[group].includes(value);
}

const STAGE_TIMESTAMP_FIELD = {
  hired: "hiredAt",
  inProcess: "interviewingAt",
  rejected: "rejectedAt",
};

function statusTimestamp(app, group) {
  const field = STAGE_TIMESTAMP_FIELD[group];
  return app[field] || app.statusUpdatedAt || app.appliedAt;
}

function exportCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers.map((h) => JSON.stringify(r[h] ?? "")).join(","),
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ExportButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-1.5 rounded-xl bg-[#FCFCFA] border border-black/12 text-black/70 hover:text-[#000000] hover:border-[#000000] transition cursor-pointer"
    >
      <Download size={12} />
      Export CSV
    </button>
  );
}

function ChartTooltip({ active, payload, label, series }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-black/12 px-4 py-3">
      <p className="text-xs font-extrabold text-[#000000] mb-1.5">{label}</p>
      <div className="space-y-1">
        {series.map((s) => {
          const item = payload.find((p) => p.dataKey === s.key);
          if (!item) return null;
          return (
            <p
              key={s.key}
              className="text-xs text-black/60 font-semibold flex items-center gap-2"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              {s.label}:{" "}
              <span className="font-extrabold text-[#000000]">
                {item.value}
              </span>
            </p>
          );
        })}
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, onExport, children }) {
  return (
    <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-extrabold text-[#000000]">{title}</h2>
          {subtitle && (
            <p className="text-xs font-medium text-black/50 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {onExport && <ExportButton onClick={onExport} />}
      </div>
      {children}
    </div>
  );
}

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
      setLoading(true);
      try {
        const [appsSnap, jobsSnap] = await Promise.all([
          getDocs(collection(db, "applications")),
          getDocs(collection(db, "jobs")),
        ]);
        setApplications(appsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setJobs(jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Error loading report data:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [checking]);

  const pipelineBreakdown = useMemo(() => {
    const total = applications.length;
    const hired = applications.filter((a) => matchesStatus(a, "hired")).length;
    const inProcess = applications.filter((a) =>
      matchesStatus(a, "inProcess"),
    ).length;
    const rejected = applications.filter((a) =>
      matchesStatus(a, "rejected"),
    ).length;
    const newApplied = Math.max(0, total - hired - inProcess - rejected);

    const pct = (val) => (total > 0 ? Math.round((val / total) * 100) : 0);

    const segments = [
      {
        name: "In Hiring Process",
        value: inProcess,
        pct: pct(inProcess),
        color: COLOR_INTERVIEWED,
      },
      {
        name: "Hired",
        value: hired,
        pct: pct(hired),
        color: COLOR_HIRED,
      },
      {
        name: "New / Applied",
        value: newApplied,
        pct: pct(newApplied),
        color: COLOR_APPLIED,
      },
      {
        name: "Rejected",
        value: rejected,
        pct: pct(rejected),
        color: COLOR_REJECTED,
      },
    ];

    const hireRate = total > 0 ? Math.round((hired / total) * 100) : 0;
    const openJobs = jobs.filter(
      (j) => j.status === "Open" || j.status === "Active",
    ).length;

    return {
      total,
      hired,
      inProcess,
      rejected,
      newApplied,
      hireRate,
      openJobs,
      segments,
    };
  }, [applications, jobs]);

  const applicationsOverTime = useMemo(() => {
    const months = lastNMonths(MONTHS_WINDOW);
    return months.map((m) => ({
      month: m.label,
      applications: applications.filter(
        (a) => monthKeyOf(a.appliedAt) === m.key,
      ).length,
    }));
  }, [applications]);

  const hiringTrends = useMemo(() => {
    const months = lastNMonths(MONTHS_WINDOW);
    return months.map((m) => ({
      month: m.label,
      hired: applications.filter(
        (a) =>
          matchesStatus(a, "hired") &&
          monthKeyOf(statusTimestamp(a, "hired")) === m.key,
      ).length,
      inProcess: applications.filter(
        (a) =>
          matchesStatus(a, "inProcess") &&
          monthKeyOf(statusTimestamp(a, "inProcess")) === m.key,
      ).length,
      rejected: applications.filter(
        (a) =>
          matchesStatus(a, "rejected") &&
          monthKeyOf(statusTimestamp(a, "rejected")) === m.key,
      ).length,
    }));
  }, [applications]);

  const applicationsPerJob = useMemo(() => {
    const map = new Map();
    applications.forEach((a) => {
      const title = a.jobTitle || "Untitled";
      map.set(title, (map.get(title) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([title, count]) => ({ title, applications: count }))
      .sort((a, b) => b.applications - a.applications)
      .slice(0, 7);
  }, [applications]);

  const topEmployers = useMemo(() => {
    const jobsByEmployer = new Map();
    jobs.forEach((j) => {
      const key = j.employerUid || j.companyName || "unknown";
      if (!jobsByEmployer.has(key)) {
        jobsByEmployer.set(key, {
          companyName: j.companyName || "—",
          jobsPosted: 0,
        });
      }
      jobsByEmployer.get(key).jobsPosted += 1;
    });

    const appsByEmployer = new Map();
    applications.forEach((a) => {
      const key = a.employerUid || a.companyName || "unknown";
      if (!appsByEmployer.has(key)) {
        appsByEmployer.set(key, { total: 0, hired: 0 });
      }
      const rec = appsByEmployer.get(key);
      rec.total += 1;
      if (matchesStatus(a, "hired")) rec.hired += 1;
    });

    return Array.from(jobsByEmployer.entries())
      .map(([key, info]) => {
        const appInfo = appsByEmployer.get(key) || { total: 0, hired: 0 };
        const hireRate =
          appInfo.total > 0
            ? Math.round((appInfo.hired / appInfo.total) * 100)
            : 0;
        return {
          key,
          companyName: info.companyName,
          jobsPosted: info.jobsPosted,
          totalApplications: appInfo.total,
          hireRate,
        };
      })
      .sort((a, b) => b.totalApplications - a.totalApplications)
      .slice(0, 5);
  }, [jobs, applications]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const handlePdfExport = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: "#FCFCFA",
        useCORS: true,
      });
      const imgData = canvas.toDataURL("image/png");

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`reports-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error("Error exporting reports PDF:", err);
    } finally {
      setExportingPdf(false);
    }
  };

  const periodLabel = new Date().toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const activeDonutData =
    pipelineBreakdown.total > 0
      ? pipelineBreakdown.segments.filter((s) => s.value > 0)
      : [{ name: "No Data", value: 1, color: "rgba(0,0,0,0.08)" }];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main
        className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"
          }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight">
                  Reports &amp; Analytics
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  <Sparkles size={11} />
                  {periodLabel}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                Real-time recruitment velocity, funnel conversion, and employer
                activity metrics.
              </p>
            </div>

            <button
              onClick={handlePdfExport}
              disabled={loading || exportingPdf}
              className="inline-flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] hover:bg-black/85 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed self-start"
            >
              <FileDown size={14} style={{ color: BRAND_BLUE }} />
              {exportingPdf ? "Preparing PDF…" : "Export All (PDF)"}
            </button>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-black/12 p-12 text-center text-xs font-bold text-black/45">
              Loading analytics…
            </div>
          ) : (
            <div className="space-y-5" ref={reportRef}>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                      Total Applications
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                      {pipelineBreakdown.total}
                    </p>
                    <p className="text-[11px] font-medium text-black/45 mt-1">
                      All-time submissions
                    </p>
                  </div>
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}
                  >
                    <Users size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                      Total Hired
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                      {pipelineBreakdown.hired}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                      Successful placements
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                      Overall Hire Rate
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                      {pipelineBreakdown.hireRate}%
                    </p>
                    <p
                      className="text-[11px] font-semibold mt-1"
                      style={{ color: BRAND_BLUE }}
                    >
                      Conversion efficiency
                    </p>
                  </div>
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}
                  >
                    <TrendingUp size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                      Active Jobs
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                      {pipelineBreakdown.openJobs}
                    </p>
                    <p className="text-[11px] font-medium text-black/45 mt-1">
                      Of {jobs.length} total listings
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-black/5 text-[#000000] flex items-center justify-center shrink-0">
                    <Briefcase size={20} />
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-base font-extrabold text-[#000000]">
                      Recruitment Funnel Distribution
                    </h2>
                    <p className="text-xs font-medium text-black/50 mt-0.5">
                      Proportional breakdown across every candidate stage
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-black/55 tabular-nums">
                    {pipelineBreakdown.total} Total Candidates
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-black/6 overflow-hidden flex gap-1 p-0.5 mb-4">
                  {pipelineBreakdown.total > 0 ? (
                    pipelineBreakdown.segments
                      .filter((s) => s.value > 0)
                      .map((seg) => (
                        <div
                          key={seg.name}
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(4, seg.pct)}%`,
                            backgroundColor: seg.color,
                          }}
                          title={`${seg.name}: ${seg.value} (${seg.pct}%)`}
                        />
                      ))
                  ) : (
                    <div className="w-full h-full rounded-full bg-black/10" />
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {pipelineBreakdown.segments.map((seg) => (
                    <div
                      key={seg.name}
                      className="flex items-center justify-between rounded-xl bg-[#FCFCFA] border border-black/8 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-xs font-bold text-black/70 truncate">
                          {seg.name}
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-[#000000] tabular-nums ml-2">
                        {seg.value}{" "}
                        <span className="text-black/40 font-bold">
                          ({seg.pct}%)
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7">
                  <ChartCard
                    title="Applications Over Time"
                    subtitle="Monthly submission volume across the last 7 months"
                    onExport={() =>
                      exportCsv(
                        "applications-over-time.csv",
                        applicationsOverTime,
                      )
                    }
                  >
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={applicationsOverTime}>
                          <defs>
                            <linearGradient
                              id="appsBlueFill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor={BRAND_BLUE}
                                stopOpacity={0.22}
                              />
                              <stop
                                offset="95%"
                                stopColor={BRAND_BLUE}
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="4 4"
                            stroke="rgba(0,0,0,0.07)"
                          />
                          <XAxis
                            dataKey="month"
                            tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                            axisLine={{ stroke: "rgba(0,0,0,0.1)" }}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            content={(props) => (
                              <ChartTooltip
                                {...props}
                                series={[
                                  {
                                    key: "applications",
                                    label: "Applications",
                                    color: BRAND_BLUE,
                                  },
                                ]}
                              />
                            )}
                          />
                          <Area
                            type="monotone"
                            dataKey="applications"
                            stroke={BRAND_BLUE}
                            strokeWidth={2.5}
                            fill="url(#appsBlueFill)"
                            dot={{ r: 4, fill: BRAND_BLUE }}
                            activeDot={{ r: 6 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </ChartCard>
                </div>
                <div className="lg:col-span-5">
                  <ChartCard
                    title="Pipeline Stage Mix"
                    subtitle="Share of candidates by outcome"
                    onExport={() =>
                      exportCsv(
                        "pipeline-stage-mix.csv",
                        pipelineBreakdown.segments.map((s) => ({
                          stage: s.name,
                          candidates: s.value,
                          sharePercent: s.pct,
                        })),
                      )
                    }
                  >
                    <div className="h-72 flex flex-col justify-between">
                      <div className="relative h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={activeDonutData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={56}
                              outerRadius={80}
                              paddingAngle={3}
                              stroke="none"
                            >
                              {activeDonutData.map((entry, idx) => (
                                <Cell key={idx} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value, name) => [
                                `${value} candidates`,
                                name,
                              ]}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-2xl font-extrabold text-[#000000] tabular-nums">
                            {pipelineBreakdown.total}
                          </span>
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45">
                            Total Apps
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-black/8">
                        {pipelineBreakdown.segments.map((seg) => (
                          <div
                            key={seg.name}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="flex items-center gap-1.5 font-bold text-black/65 truncate">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: seg.color }}
                              />
                              <span className="truncate">{seg.name}</span>
                            </span>
                            <span className="font-extrabold text-[#000000] tabular-nums ml-1">
                              {seg.pct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </ChartCard>
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <ChartCard
                  title="Hiring Trends"
                  subtitle="Monthly outcomes across active pipeline stages"
                  onExport={() => exportCsv("hiring-trends.csv", hiringTrends)}
                >
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={hiringTrends}>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          stroke="rgba(0,0,0,0.07)"
                        />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                          axisLine={{ stroke: "rgba(0,0,0,0.1)" }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          content={(props) => (
                            <ChartTooltip
                              {...props}
                              series={[
                                {
                                  key: "inProcess",
                                  label: "In Hiring Process",
                                  color: COLOR_INTERVIEWED,
                                },
                                {
                                  key: "hired",
                                  label: "Hired",
                                  color: COLOR_HIRED,
                                },
                                {
                                  key: "rejected",
                                  label: "Rejected",
                                  color: COLOR_REJECTED,
                                },
                              ]}
                            />
                          )}
                        />
                        <Legend
                          verticalAlign="bottom"
                          height={32}
                          iconType="circle"
                          formatter={(value) => (
                            <span className="text-xs font-bold text-black/60">
                              {value === "hired"
                                ? "Hired"
                                : value === "inProcess"
                                  ? "In Hiring Process"
                                  : "Rejected"}
                            </span>
                          )}
                        />
                        <Line
                          type="monotone"
                          dataKey="inProcess"
                          stroke={COLOR_INTERVIEWED}
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: COLOR_INTERVIEWED }}
                          activeDot={{ r: 6 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="hired"
                          stroke={COLOR_HIRED}
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: COLOR_HIRED }}
                          activeDot={{ r: 6 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="rejected"
                          stroke={COLOR_REJECTED}
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: COLOR_REJECTED }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="Applications Per Job"
                  subtitle="Top 7 roles ranked by candidate demand"
                  onExport={() =>
                    exportCsv("applications-per-job.csv", applicationsPerJob)
                  }
                >
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={applicationsPerJob}>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          stroke="rgba(0,0,0,0.07)"
                        />
                        <XAxis
                          dataKey="title"
                          tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                          axisLine={{ stroke: "rgba(0,0,0,0.1)" }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "rgba(0,0,0,0.45)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(59,130,246,0.06)" }}
                          content={(props) => (
                            <ChartTooltip
                              {...props}
                              series={[
                                {
                                  key: "applications",
                                  label: "Applications",
                                  color: BRAND_BLUE,
                                },
                              ]}
                            />
                          )}
                        />
                        <Bar
                          dataKey="applications"
                          fill="#000000"
                          radius={[8, 8, 0, 0]}
                          maxBarSize={44}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>
              <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-black/10">
                  <div>
                    <h2 className="text-base font-extrabold text-[#000000]">
                      Top Employers by Activity
                    </h2>
                    <p className="text-xs font-medium text-black/50 mt-0.5">
                      Leading companies ranked by candidate volume and hire
                      conversion
                    </p>
                  </div>
                  <ExportButton
                    onClick={() => exportCsv("top-employers.csv", topEmployers)}
                  />
                </div>
                {topEmployers.length === 0 ? (
                  <div className="p-10 text-center text-xs font-bold text-black/45">
                    No employer activity yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                          <th className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                            Rank
                          </th>
                          <th className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                            Company
                          </th>
                          <th className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                            Jobs Posted
                          </th>
                          <th className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                            Total Applications
                          </th>
                          <th className="px-6 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                            Hire Rate
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/8">
                        {topEmployers.map((emp, idx) => (
                          <tr
                            key={emp.key}
                            className="hover:bg-[#FCFCFA] transition-colors"
                          >
                            <td className="px-6 py-3.5">
                              <span
                                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums"
                                style={{
                                  backgroundColor:
                                    idx === 0 ? "#3B82F61A" : "rgba(0,0,0,0.06)",
                                  color: idx === 0 ? BRAND_BLUE : "#000000",
                                }}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-xl bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">
                                  {(emp.companyName || "?")
                                    .charAt(0)
                                    .toUpperCase()}
                                </div>
                                <span className="font-extrabold text-[#000000] text-[13.5px]">
                                  {emp.companyName}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-3.5 text-xs font-bold text-black/65 tabular-nums">
                              {emp.jobsPosted}
                            </td>
                            <td className="px-6 py-3.5 text-xs font-bold text-black/65 tabular-nums">
                              {emp.totalApplications}
                            </td>
                            <td className="px-6 py-3.5">
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 tabular-nums">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                {emp.hireRate}%
                              </span>
                            </td>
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