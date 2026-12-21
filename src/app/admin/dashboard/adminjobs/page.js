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
  where,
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
  ExternalLink,
  UserCheck,
  ShieldCheck,
  Sparkles,
  Plus,
  Briefcase,
  Users,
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

const POSTING_MODE_CONFIG = {
  own: {
    label: "My Company",
    icon: ShieldCheck,
    style: { backgroundColor: "#3B82F614", color: BRAND_BLUE },
  },
  external: {
    label: "External",
    icon: ExternalLink,
    style: { backgroundColor: "rgba(0,0,0,0.06)", color: "#000000" },
  },
  referral: {
    label: "Referral",
    icon: UserCheck,
    style: { backgroundColor: "rgba(0,0,0,0.06)", color: "#000000" },
  },
};

const POSTING_MODE_OPTIONS = [
  "All Types",
  "My Company",
  "External",
  "Referral",
];

const POSTING_MODE_LABEL_TO_KEY = {
  "My Company": "own",
  External: "external",
  Referral: "referral",
};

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

function staffDisplayName(staff) {
  if (!staff) return "Unknown staff";
  const name = [staff.firstName, staff.lastName].filter(Boolean).join(" ");
  return name || staff.email || "Unknown staff";
}

function getInitials(name) {
  const parts = (name || "JA").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function PostingModeBadge({ mode }) {
  const cfg = POSTING_MODE_CONFIG[mode] || POSTING_MODE_CONFIG.own;
  const Icon = cfg.icon;
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-md whitespace-nowrap"
      style={cfg.style}
    >
      <Icon size={11} />
      {cfg.label}
    </span>
  );
}

// Shows the first 6 characters of an email with "...".
// Hover (or tap) shows the full address in a small pop-up.
function MaskedEmail({ email }) {
  const [pos, setPos] = useState(null);
  if (!email) return <span>—</span>;
  const short = email.length > 6 ? `${email.slice(0, 6)}...` : email;

  const show = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ x: r.left, y: r.bottom + 6 });
  };

  return (
    <span
      className="cursor-default"
      onMouseEnter={show}
      onMouseLeave={() => setPos(null)}
      onClick={(e) => (pos ? setPos(null) : show(e))}
    >
      {short}
      {pos && (
        <span
          style={{ position: "fixed", left: pos.x, top: pos.y }}
          className="z-50 bg-[#000000] text-[#FCFCFA] text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          {email}
        </span>
      )}
    </span>
  );
}

function PostedBy({ staff }) {
  const who = staffDisplayName(staff);
  return who.includes("@") ? <MaskedEmail email={who} /> : <span>{who}</span>;
}

function MiniSparkline({ values = [25, 42, 60, 78, 96], color = BRAND_BLUE }) {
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

// Small bar, right next to the number.
function ApplicantMeter({ count = 0, max = 30 }) {
  const pct = Math.min(100, Math.round(((count || 0) / Math.max(max, 1)) * 100));
  return (
    <div className="flex items-center gap-2">
      <div className="w-12 h-1.5 rounded-full bg-black/8 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${count > 0 ? Math.max(15, pct) : 0}%`,
            backgroundColor: count > 0 ? BRAND_BLUE : "transparent",
          }}
        />
      </div>
      <span className="text-xs font-extrabold text-[#000000] tabular-nums">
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
    <th className="px-3 py-3">
      <button
        onClick={() => onSort(field)}
        className={`flex items-center gap-1.5 uppercase tracking-wider font-extrabold text-[10.5px] transition cursor-pointer whitespace-nowrap ${active ? "text-[#000000]" : "text-black/45 hover:text-[#000000]"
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
  const [staffMap, setStaffMap] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [modeFilter, setModeFilter] = useState("All Types");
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
      const jobsQ = query(
        collection(db, "jobs"),
        where("postedByAdmin", "==", true),
        orderBy("createdAt", "desc"),
      );
      const [jobsSnap, staffSnap] = await Promise.all([
        getDocs(jobsQ),
        getDocs(collection(db, "admin_staff")),
      ]);

      const staffLookup = {};
      staffSnap.docs.forEach((d) => {
        staffLookup[d.id] = d.data();
      });
      setStaffMap(staffLookup);

      const loaded = jobsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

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
      console.error("Error loading admin jobs:", err);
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
    const ownCount = jobs.filter(
      (j) => (j.postingMode || "own") === "own",
    ).length;
    const externalCount = jobs.filter(
      (j) => j.postingMode === "external" || j.postingMode === "referral",
    ).length;
    const totalApplicants = jobs.reduce(
      (sum, j) => sum + (Number(j.applicants) || 0),
      0,
    );
    const maxApplicants = Math.max(
      ...jobs.map((j) => Number(j.applicants) || 0),
      10,
    );
    return {
      total,
      ownCount,
      externalCount,
      totalApplicants,
      maxApplicants,
    };
  }, [jobs]);

  const filtered = useMemo(() => {
    let rows = [...jobs];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter((j) => (j.title || "").toLowerCase().includes(q));
    }

    if (statusFilter !== "All Status") {
      rows = rows.filter((j) => j.status === statusFilter);
    }

    if (modeFilter !== "All Types") {
      const key = POSTING_MODE_LABEL_TO_KEY[modeFilter];
      rows = rows.filter((j) => (j.postingMode || "own") === key);
    }

    rows.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "title":
          cmp = (a.title || "").localeCompare(b.title || "");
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
  }, [jobs, search, statusFilter, modeFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(
    (page - 1) * PAGE_SIZE,
    (page - 1) * PAGE_SIZE + PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, modeFilter]);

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

  const openApplicants = (jobId) =>
    router.push(`/admin/dashboard/job-applicants?jobId=${jobId}`);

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
                  Admin-Posted Jobs
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  <Sparkles size={11} />
                  Staff Curated
                </span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                Manage jobs created directly by Jobs Abroad staff across
                company, external, and referral tracks.
              </p>
            </div>

            <button
              onClick={() => router.push("/admin/dashboard/admincreatejob")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer self-start"
            >
              <Plus size={14} style={{ color: BRAND_BLUE }} />
              Create Admin Job
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Staff-Posted Jobs
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.total}
                </p>
                <p className="text-[11px] font-medium text-black/45 mt-1">
                  Published from admin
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
                  My Company Track
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.ownCount}
                </p>
                <p
                  className="text-[11px] font-semibold mt-1"
                  style={{ color: BRAND_BLUE }}
                >
                  Direct internal roles
                </p>
              </div>
              <MiniSparkline
                values={[30, 52, 48, 76, 94]}
                color={BRAND_BLUE}
              />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  External &amp; Referral
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.externalCount}
                </p>
                <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                  Partner &amp; sourced links
                </p>
              </div>
              <MiniSparkline values={[20, 38, 62, 74, 88]} color="#10b981" />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Total Applicants
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.totalApplicants}
                </p>
                <p className="text-[11px] font-medium text-black/45 mt-1">
                  Across admin listings
                </p>
              </div>
              <MiniSparkline
                values={[18, 44, 66, 82, 100]}
                color={BRAND_BLUE}
              />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {POSTING_MODE_OPTIONS.map((m) => {
                const active = modeFilter === m;
                return (
                  <button
                    key={m}
                    onClick={() => setModeFilter(m)}
                    className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition cursor-pointer ${active
                      ? "bg-[#000000] text-[#FCFCFA]"
                      : "bg-[#FCFCFA] text-black/60 hover:text-[#000000]"
                      }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer self-start sm:self-auto"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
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
                  Curated Listings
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
                  placeholder="Search jobs..."
                  className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  Loading admin-posted jobs…
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  No admin-posted jobs match your filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-black/10 bg-[#FCFCFA]">
                        <th className="px-3 py-3 w-9">
                          <input
                            type="checkbox"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAll}
                            className="w-4 h-4 rounded border-black/25 accent-[#3B82F6] cursor-pointer"
                          />
                        </th>
                        <SortHeader
                          label="Job Title"
                          field="title"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-3 py-3 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider whitespace-nowrap">
                          Posting Type
                        </th>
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
                        <th className="px-3 py-3 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider whitespace-nowrap">
                          Posted By
                        </th>
                        <SortHeader
                          label="Posted"
                          field="createdAt"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-3 py-3 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider text-right whitespace-nowrap">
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
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={selected.has(job.id)}
                              onChange={() => toggleSelect(job.id)}
                              className="w-4 h-4 rounded border-black/25 accent-[#3B82F6] cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">
                                {getInitials(job.title)}
                              </div>
                              <p className="font-extrabold text-[#000000] text-[13.5px] whitespace-nowrap">
                                {job.title || "Untitled"}
                              </p>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <PostingModeBadge mode={job.postingMode || "own"} />
                          </td>
                          <td className="px-3 py-3">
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
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => openApplicants(job.id)}
                              title="View applicants"
                              className="cursor-pointer"
                            >
                              <ApplicantMeter
                                count={job.applicants || 0}
                                max={metrics.maxApplicants}
                              />
                            </button>
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold text-black/65 whitespace-nowrap">
                            <PostedBy staff={staffMap[job.postedByAdminUid]} />
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold text-black/55 tabular-nums whitespace-nowrap">
                            {formatDate(job.createdAt)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                              <button
                                onClick={() => openApplicants(job.id)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-black/12 text-[#000000] text-xs font-extrabold hover:border-black transition cursor-pointer"
                              >
                                <Users size={11} />
                                Applicants
                              </button>
                              <button
                                onClick={() =>
                                  router.push(
                                    `/admin/dashboard/admincreatejob?draftId=${job.id}`,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer"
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