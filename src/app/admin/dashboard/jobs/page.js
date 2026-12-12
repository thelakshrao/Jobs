"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  deleteDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  getDocs,
} from "firebase/firestore";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";
import {
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Briefcase,
  Sparkles,
  Plus,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const PAGE_SIZE = 8;

const STATUS_PILL = {
  Open: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  Paused: "bg-amber-50 text-amber-700 border-amber-200/80",
  Closed: "bg-rose-50 text-rose-600 border-rose-200/80",
  Draft: "bg-black/5 text-black/65 border-black/10",
};

const STATUS_DOT = {
  Open: "bg-emerald-500",
  Active: "bg-emerald-500",
  Paused: "bg-amber-500",
  Closed: "bg-rose-500",
  Draft: "bg-black/40",
};

const STATUS_OPTIONS = ["All Status", "Open", "Draft", "Paused", "Closed"];

function formatDate(dateInput) {
  if (!dateInput) return "—";
  const date =
    typeof dateInput?.toDate === "function"
      ? dateInput.toDate()
      : new Date(dateInput);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function dateMs(dateInput) {
  if (!dateInput) return 0;
  const date =
    typeof dateInput?.toDate === "function"
      ? dateInput.toDate()
      : new Date(dateInput);
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

function getInitials(name) {
  const parts = (name || "JA").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function MiniSparkline({ values = [20, 45, 32, 68, 92], color = BRAND_BLUE }) {
  const labels = ["M", "T", "W", "T", "F"];
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-1.5 h-12 shrink-0">
      {values.map((val, idx) => {
        const isLast = idx === values.length - 1;
        const heightPct = Math.max(18, Math.round((val / max) * 100));
        return (
          <div key={idx} className="flex flex-col items-center gap-1">
            <div className="w-1.5 h-8 rounded-full bg-black/6 flex items-end overflow-hidden">
              <div
                className="w-full rounded-full transition-all"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: isLast ? color : "rgba(0,0,0,0.14)",
                }}
              />
            </div>
            <span className="text-[9px] font-bold text-black/35">
              {labels[idx]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ApplicantMeter({ count = 0, max = 50 }) {
  const pct = Math.min(100, Math.round(((count || 0) / Math.max(max, 1)) * 100));
  return (
    <div className="flex items-center gap-2.5 min-w-[105px]">
      <div className="flex-1 h-1.5 rounded-full bg-black/8 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${count > 0 ? Math.max(10, pct) : 0}%`,
            backgroundColor: count > 0 ? BRAND_BLUE : "transparent",
          }}
        />
      </div>
      <span className="text-xs font-extrabold text-[#000000] tabular-nums w-6 text-right">
        {count || 0}
      </span>
    </div>
  );
}

function SortHeader({ label, field, sortField, sortDir, onSort }) {
  const active = sortField === field;
  const Icon = !active
    ? ChevronsUpDown
    : sortDir === "asc"
      ? ChevronUp
      : ChevronDown;
  return (
    <th className="px-4 py-3.5">
      <button
        onClick={() => onSort(field)}
        className={`flex items-center gap-1.5 uppercase tracking-wider font-extrabold text-[10.5px] transition cursor-pointer ${active ? "text-[#000000]" : "text-black/45 hover:text-[#000000]"
          }`}
      >
        {label}
        <Icon size={12} style={{ color: active ? BRAND_BLUE : undefined }} />
      </button>
    </th>
  );
}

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

  const loadJobs = async () => {
    setLoading(true);
    try {
      const jobsQ = query(collection(db, "jobs"), orderBy("createdAt", "desc"));
      const snap = await getDocs(jobsQ);
      const loaded = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const today = new Date().toISOString().split("T")[0];
      const expiredJobs = loaded.filter(
        (job) =>
          job.status === "Open" &&
          job.applicationDeadline &&
          job.applicationDeadline < today,
      );

      if (expiredJobs.length > 0) {
        await Promise.all(
          expiredJobs.map((job) =>
            updateDoc(doc(db, "jobs", job.id), {
              status: "Closed",
              updatedAt: new Date().toISOString(),
            }),
          ),
        );
      }

      const finalLoaded = loaded.map((job) =>
        expiredJobs.some((ej) => ej.id === job.id)
          ? { ...job, status: "Closed" }
          : job,
      );

      setJobs(finalLoaded);
    } catch (err) {
      console.error("Error loading jobs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (checking) return;
    loadJobs();
  }, [checking]);

  const metrics = useMemo(() => {
    const total = jobs.length;
    const open = jobs.filter(
      (j) => j.status === "Open" || j.status === "Active",
    ).length;
    const drafts = jobs.filter((j) => j.status === "Draft").length;
    const totalApplicants = jobs.reduce(
      (sum, j) => sum + (Number(j.applicants) || 0),
      0,
    );
    const maxApplicants = Math.max(
      ...jobs.map((j) => Number(j.applicants) || 0),
      10,
    );
    return { total, open, drafts, totalApplicants, maxApplicants };
  }, [jobs]);

  const departments = useMemo(() => {
    const set = new Set(
      jobs.map((j) => j.department).filter((d) => d && d.trim()),
    );
    return ["All Categories", ...Array.from(set).sort()];
  }, [jobs]);

  const jobTypes = useMemo(() => {
    const set = new Set(
      jobs.map((j) => j.jobType).filter((v) => v && v.trim()),
    );
    return ["All Job Types", ...Array.from(set).sort()];
  }, [jobs]);

  const workTypes = useMemo(() => {
    const set = new Set(
      jobs.map((j) => j.workType).filter((v) => v && v.trim()),
    );
    return ["All Work Types", ...Array.from(set).sort()];
  }, [jobs]);

  const filtered = useMemo(() => {
    let rows = [...jobs];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (j) =>
          (j.title || "").toLowerCase().includes(q) ||
          (j.companyName || "").toLowerCase().includes(q),
      );
    }

    if (statusFilter !== "All Status") {
      rows = rows.filter((j) => j.status === statusFilter);
    }

    if (deptFilter !== "All Categories") {
      rows = rows.filter((j) => j.department === deptFilter);
    }

    if (locationQuery.trim()) {
      const q = locationQuery.trim().toLowerCase();
      rows = rows.filter((j) => {
        const loc = (j.location || "").toLowerCase();
        const country = (j.targetCountry || "").toLowerCase();
        return loc.includes(q) || country.includes(q);
      });
    }

    if (jobTypeFilter !== "All Job Types") {
      rows = rows.filter((j) => j.jobType === jobTypeFilter);
    }

    if (workTypeFilter !== "All Work Types") {
      rows = rows.filter((j) => j.workType === workTypeFilter);
    }

    rows.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "title":
          cmp = (a.title || "").localeCompare(b.title || "");
          break;
        case "companyName":
          cmp = (a.companyName || "").localeCompare(b.companyName || "");
          break;
        case "department":
          cmp = (a.department || "").localeCompare(b.department || "");
          break;
        case "status":
          cmp = (a.status || "").localeCompare(b.status || "");
          break;
        case "applicants":
          cmp = (a.applicants || 0) - (b.applicants || 0);
          break;
        case "createdAt":
        default:
          cmp = dateMs(a.createdAt) - dateMs(b.createdAt);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return rows;
  }, [
    jobs,
    search,
    statusFilter,
    deptFilter,
    locationQuery,
    jobTypeFilter,
    workTypeFilter,
    sortField,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(
    (page - 1) * PAGE_SIZE,
    (page - 1) * PAGE_SIZE + PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [
    search,
    statusFilter,
    deptFilter,
    locationQuery,
    jobTypeFilter,
    workTypeFilter,
  ]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (pageRows.every((j) => selected.has(j.id))) {
      setSelected((prev) => {
        const next = new Set(prev);
        pageRows.forEach((j) => next.delete(j.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        pageRows.forEach((j) => next.add(j.id));
        return next;
      });
    }
  };

  const updateStatus = async (jobId, status) => {
    try {
      await updateDoc(doc(db, "jobs", jobId), { status });
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, status } : j)),
      );
    } catch (err) {
      console.error("Error updating job status:", err);
    }
  };

  const handleDelete = async (jobId) => {
    if (!window.confirm("Delete this job listing? This cannot be undone.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, "jobs", jobId));
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    } catch (err) {
      console.error("Error deleting job:", err);
    }
  };

  const [bulkWorking, setBulkWorking] = useState(false);
  const selectedIds = Array.from(selected);

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedIds.length} job listing${selectedIds.length > 1 ? "s" : ""
        }? This cannot be undone.`,
      )
    ) {
      return;
    }
    setBulkWorking(true);
    try {
      await Promise.all(
        selectedIds.map((id) => deleteDoc(doc(db, "jobs", id))),
      );
      setJobs((prev) => prev.filter((j) => !selected.has(j.id)));
      setSelected(new Set());
    } catch (err) {
      console.error("Error bulk deleting jobs:", err);
    } finally {
      setBulkWorking(false);
    }
  };

  const handleBulkStatus = async (status) => {
    if (selectedIds.length === 0) return;
    setBulkWorking(true);
    try {
      await Promise.all(
        selectedIds.map((id) => updateDoc(doc(db, "jobs", id), { status })),
      );
      setJobs((prev) =>
        prev.map((j) => (selected.has(j.id) ? { ...j, status } : j)),
      );
      setSelected(new Set());
    } catch (err) {
      console.error("Error bulk updating job status:", err);
    } finally {
      setBulkWorking(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const allOnPageSelected =
    pageRows.length > 0 && pageRows.every((j) => selected.has(j.id));

  const hasActiveFilters =
    search.trim() ||
    statusFilter !== "All Status" ||
    deptFilter !== "All Categories" ||
    locationQuery.trim() ||
    jobTypeFilter !== "All Job Types" ||
    workTypeFilter !== "All Work Types";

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
                  Job Listings
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  <Sparkles size={11} />
                  Portal Directory
                </span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                Monitor, approve, and manage every employer and platform job
                listing.
              </p>
            </div>

            <button
              onClick={() => router.push("/admin/dashboard/admincreatejob")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer self-start"
            >
              <Plus size={14} style={{ color: BRAND_BLUE }} />
              Post New Job
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Total Listings
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.total}
                </p>
                <p className="text-[11px] font-medium text-black/45 mt-1">
                  All registered jobs
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}
              >
                <Briefcase size={20} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Active &amp; Open
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.open}
                </p>
                <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                  Accepting candidates
                </p>
              </div>
              <MiniSparkline values={[35, 50, 42, 74, 96]} color="#10b981" />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Pending Drafts
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.drafts}
                </p>
                <p className="text-[11px] font-semibold text-amber-600 mt-1">
                  Awaiting approval
                </p>
              </div>
              <MiniSparkline values={[60, 45, 55, 30, 40]} color="#f59e0b" />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Total Applicants
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.totalApplicants}
                </p>
                <p
                  className="text-[11px] font-semibold mt-1"
                  style={{ color: BRAND_BLUE }}
                >
                  Across all roles
                </p>
              </div>
              <MiniSparkline
                values={[22, 48, 61, 80, 100]}
                color={BRAND_BLUE}
              />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-black/60">
                <SlidersHorizontal size={13} style={{ color: BRAND_BLUE }} />
                <span>Filter &amp; Locate Roles</span>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("All Status");
                    setDeptFilter("All Categories");
                    setLocationQuery("");
                    setJobTypeFilter("All Job Types");
                    setWorkTypeFilter("All Work Types");
                  }}
                  className="text-xs font-extrabold hover:underline cursor-pointer"
                  style={{ color: BRAND_BLUE }}
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <MapPin
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40"
                />
                <input
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="City, state, or target country..."
                  className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={jobTypeFilter}
                onChange={(e) => setJobTypeFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {jobTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={workTypeFilter}
                onChange={(e) => setWorkTypeFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {workTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {selected.size > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border"
              style={{
                backgroundColor: "#3B82F60F",
                borderColor: "#3B82F638",
              }}
            >
              <p className="text-xs font-extrabold" style={{ color: BRAND_BLUE }}>
                {selected.size} listing{selected.size > 1 ? "s" : ""} selected
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleBulkStatus("Open")}
                  disabled={bulkWorking}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 disabled:opacity-50 transition cursor-pointer"
                >
                  <CheckCircle2 size={13} />
                  Approve
                </button>
                <button
                  onClick={() => handleBulkStatus("Closed")}
                  disabled={bulkWorking}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 transition cursor-pointer"
                >
                  <XCircle size={13} />
                  Close
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkWorking}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
                <button
                  onClick={() => setSelected(new Set())}
                  disabled={bulkWorking}
                  title="Clear selection"
                  className="w-7 h-7 rounded-xl flex items-center justify-center text-black/50 hover:bg-white transition disabled:opacity-50 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base sm:text-lg font-extrabold text-[#000000]">
                  All Job Listings
                </h2>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-black/6 text-black/65 tabular-nums">
                  {filtered.length}
                </span>
              </div>

              <div className="relative w-full sm:w-72">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search jobs or employers..."
                  className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  Loading job listings…
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  No jobs match your filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                        <th className="px-4 py-3.5 w-10">
                          <input
                            type="checkbox"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAll}
                            className="w-4 h-4 rounded border-black/25 accent-[#3B82F6] cursor-pointer"
                          />
                        </th>
                        <SortHeader
                          label="Job Role"
                          field="title"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Employer"
                          field="companyName"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Department"
                          field="department"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Status"
                          field="status"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Applicants"
                          field="applicants"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Posted"
                          field="createdAt"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {pageRows.map((job) => (
                        <tr
                          key={job.id}
                          className="hover:bg-[#FCFCFA] transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={selected.has(job.id)}
                              onChange={() => toggleSelect(job.id)}
                              className="w-4 h-4 rounded border-black/25 accent-[#3B82F6] cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold flex items-center justify-center shrink-0">
                                {getInitials(job.title || job.companyName)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold text-[#000000] text-[13.5px] truncate">
                                  {job.title || "Untitled"}
                                </p>
                                <p className="text-[11px] font-medium text-black/45 truncate">
                                  {[job.location || job.targetCountry, job.jobType]
                                    .filter(Boolean)
                                    .join(" · ") || "Remote / Global"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-bold text-black/70">
                            {job.companyName || "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            {job.department ? (
                              <span
                                className="text-[11px] font-extrabold px-2.5 py-1 rounded-md"
                                style={{
                                  backgroundColor: "#3B82F614",
                                  color: BRAND_BLUE,
                                }}
                              >
                                {job.department}
                              </span>
                            ) : (
                              <span className="text-xs text-black/40">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${STATUS_PILL[job.status] ||
                                "bg-black/5 text-black/65 border-black/10"
                                }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[job.status] || "bg-black/40"
                                  }`}
                              />
                              {job.status || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <ApplicantMeter
                              count={job.applicants || 0}
                              max={metrics.maxApplicants}
                            />
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums">
                            {formatDate(job.createdAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() =>
                                  router.push(
                                    `/admin/dashboard/jobs/${job.id}/edit`,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer"
                              >
                                <Pencil size={11} />
                                Edit
                              </button>
                              {job.status === "Draft" && (
                                <>
                                  <button
                                    onClick={() => updateStatus(job.id, "Open")}
                                    title="Approve"
                                    className="w-8 h-8 rounded-xl flex items-center justify-center text-emerald-700 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 transition cursor-pointer"
                                  >
                                    <CheckCircle2 size={14} />
                                  </button>
                                  <button
                                    onClick={() =>
                                      updateStatus(job.id, "Closed")
                                    }
                                    title="Reject"
                                    className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 transition cursor-pointer"
                                  >
                                    <XCircle size={14} />
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => handleDelete(job.id)}
                                title="Delete"
                                className="w-8 h-8 rounded-xl flex items-center justify-center text-black/55 bg-[#FCFCFA] border border-black/12 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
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
                  <p className="text-xs font-bold text-black/50 tabular-nums">
                    Showing {(page - 1) * PAGE_SIZE + 1}–
                    {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
                    {filtered.length}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="w-8 h-8 rounded-xl flex items-center justify-center bg-white border border-black/12 text-black/60 disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#000000] transition cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(
                        (p) =>
                          p === 1 || p === totalPages || Math.abs(p - page) <= 1,
                      )
                      .reduce((acc, p, idx, arr) => {
                        if (idx > 0 && p - arr[idx - 1] > 1) acc.push("…");
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((p, idx) =>
                        p === "…" ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="w-8 h-8 flex items-center justify-center text-black/40 text-xs font-extrabold"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={p}
                            onClick={() => setPage(p)}
                            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold transition cursor-pointer ${p === page
                              ? "bg-[#000000] text-[#FCFCFA]"
                              : "bg-white text-black/65 border border-black/12 hover:border-[#000000]"
                              }`}
                          >
                            {p}
                          </button>
                        ),
                      )}
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="w-8 h-8 rounded-xl flex items-center justify-center bg-white border border-black/12 text-black/60 disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#000000] transition cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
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