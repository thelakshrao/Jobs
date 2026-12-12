"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import {
  doc,
  getDoc,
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
import { Country } from "country-state-city";
import {
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Eye,
  Ban,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  ExternalLink,
  Users,
  Sparkles,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const PAGE_SIZE = 8;

function profileSlug(applicant) {
  if (applicant.username) return applicant.username;
  if (applicant.email) return applicant.email.split("@")[0];
  return applicant.uid || applicant.id;
}

const STATUS_PILL = {
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  Blocked: "bg-rose-50 text-rose-600 border-rose-200/80",
};

const STATUS_DOT = {
  Active: "bg-emerald-500",
  Blocked: "bg-rose-500",
};

const STATUS_OPTIONS = ["All Status", "Active", "Blocked"];

function initials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const APPLICATION_STATUS_PILL = {
  Applied: "bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200/80",
  Shortlisted: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  Hired: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  Rejected: "bg-rose-50 text-rose-600 border-rose-200/80",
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

function applicantName(applicant) {
  return (
    applicant.name ||
    [applicant.firstName, applicant.lastName].filter(Boolean).join(" ") ||
    "Unnamed"
  );
}

function applicantStatus(applicant) {
  return applicant.blocked ? "Blocked" : "Active";
}

function getApplicantRoles(a) {
  const looking = Array.isArray(a.about?.lookingForRoles)
    ? a.about.lookingForRoles
    : [];
  if (looking.length > 0) return looking;
  const fallback = a.title || a.about?.currentRole || a.about?.freelanceRole;
  return fallback ? [fallback] : [];
}

const ALL_COUNTRY_NAMES = Country.getAllCountries().map((c) => c.name);

function guessCountryFromLocation(location) {
  if (!location) return "";
  const trimmed = location.trim();
  const match = ALL_COUNTRY_NAMES.find(
    (name) => name.toLowerCase() === trimmed.toLowerCase(),
  );
  return match || "";
}

function getApplicantCountry(a) {
  if (a.country) return a.country;
  return guessCountryFromLocation(a.location);
}
function getApplicantState(a) {
  return a.state || "";
}
function getApplicantCity(a) {
  if (a.city) return a.city;
  if (a.location && !guessCountryFromLocation(a.location)) {
    return a.location.trim();
  }
  return "";
}

function parseExperienceYears(str) {
  if (!str) return 0;
  const match = String(str).match(/(\d+(\.\d+)?)/);
  return match ? parseFloat(match[1]) : 0;
}

function getExperienceType(a) {
  if (a.about?.isFresher) {
    return a.about?.hasFreelanceExp
      ? "Freelance/Part-time Experience"
      : "Fresher";
  }
  return "Professional Experience";
}

function getExperienceYears(a) {
  if (a.about?.isFresher) {
    return a.about?.hasFreelanceExp
      ? parseExperienceYears(a.about.freelanceExperience)
      : 0;
  }
  return parseExperienceYears(a.about?.experience);
}

const EXPERIENCE_FILTER_OPTIONS = [
  { label: "Any Experience", type: null, min: 0, max: Infinity },
  { label: "Fresher", type: "Fresher", min: 0, max: Infinity },
  {
    label: "Professional · 0-1 yrs",
    type: "Professional Experience",
    min: 0,
    max: 1,
  },
  {
    label: "Professional · 1-2 yrs",
    type: "Professional Experience",
    min: 1,
    max: 2,
  },
  {
    label: "Professional · 2-3 yrs",
    type: "Professional Experience",
    min: 2,
    max: 3,
  },
  {
    label: "Professional · 3-4 yrs",
    type: "Professional Experience",
    min: 3,
    max: 4,
  },
  {
    label: "Professional · 4-5 yrs",
    type: "Professional Experience",
    min: 4,
    max: 5,
  },
  {
    label: "Professional · 5-6 yrs",
    type: "Professional Experience",
    min: 5,
    max: 6,
  },
  {
    label: "Professional · 6-7 yrs",
    type: "Professional Experience",
    min: 6,
    max: 7,
  },
  {
    label: "Professional · 7-8 yrs",
    type: "Professional Experience",
    min: 7,
    max: 8,
  },
  {
    label: "Professional · 8-9 yrs",
    type: "Professional Experience",
    min: 8,
    max: 9,
  },
  {
    label: "Professional · 9-10 yrs",
    type: "Professional Experience",
    min: 9,
    max: 10,
  },
  {
    label: "Professional · 10+ yrs",
    type: "Professional Experience",
    min: 10,
    max: Infinity,
  },
  {
    label: "Freelance/Part-time · 0-1 yrs",
    type: "Freelance/Part-time Experience",
    min: 0,
    max: 1,
  },
  {
    label: "Freelance/Part-time · 1-2 yrs",
    type: "Freelance/Part-time Experience",
    min: 1,
    max: 2,
  },
  {
    label: "Freelance/Part-time · 2-3 yrs",
    type: "Freelance/Part-time Experience",
    min: 2,
    max: 3,
  },
];

function MiniSparkline({ values = [20, 42, 65, 84, 100], color = BRAND_BLUE }) {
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

function RadialAppRing({ count = 0, max = 10 }) {
  const pct = Math.min(100, Math.round(((count || 0) / Math.max(max, 1)) * 100));
  const r = 15;
  const c = 2 * Math.PI * r;
  const dash = c - (pct / 100) * c;

  return (
    <div className="relative w-10 h-10 inline-flex items-center justify-center shrink-0">
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 38 38">
        <circle
          cx="19"
          cy="19"
          r={r}
          fill="none"
          stroke="rgba(0,0,0,0.08)"
          strokeWidth="3"
        />
        <circle
          cx="19"
          cy="19"
          r={r}
          fill="none"
          stroke={count > 0 ? BRAND_BLUE : "transparent"}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={dash}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-[#000000] tabular-nums">
        {count}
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
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [sortField, setSortField] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);

  const [viewing, setViewing] = useState(null);
  const [bulkWorking, setBulkWorking] = useState(false);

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

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersSnap, applicationsSnap] = await Promise.all([
        getDocs(query(collection(db, "users"), orderBy("createdAt", "desc"))),
        getDocs(
          query(collection(db, "applications"), orderBy("appliedAt", "desc")),
        ),
      ]);
      setApplicants(usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setApplications(
        applicationsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      );
    } catch (err) {
      console.error("Error loading applicants:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (checking) return;
    loadData();
  }, [checking]);

  const applicationsByApplicant = useMemo(() => {
    const map = new Map();
    for (const app of applications) {
      const key = app.applicantUid || app.applicantId;
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(app);
    }
    return map;
  }, [applications]);

  const rows = useMemo(() => {
    return applicants.map((applicant) => {
      const apps =
        applicationsByApplicant.get(applicant.uid || applicant.id) || [];
      return {
        ...applicant,
        displayName: applicantName(applicant),
        status: applicantStatus(applicant),
        applicationsCount: apps.length,
        applicationsList: apps,
        profileSlug: profileSlug(applicant),
        country: getApplicantCountry(applicant),
        roles: getApplicantRoles(applicant),
        state: getApplicantState(applicant),
        city: getApplicantCity(applicant),
        experienceType: getExperienceType(applicant),
        experienceYears: getExperienceYears(applicant),
      };
    });
  }, [applicants, applicationsByApplicant]);

  const metrics = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((a) => a.status === "Active").length;
    const blocked = rows.filter((a) => a.status === "Blocked").length;
    const totalApps = applications.length;
    const maxApps = Math.max(...rows.map((a) => a.applicationsCount || 0), 5);
    return { total, active, blocked, totalApps, maxApps };
  }, [rows, applications]);

  const countryOptions = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      if (r.country) counts.set(r.country, (counts.get(r.country) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const roleOptions = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      r.roles.forEach((role) => {
        counts.set(role, (counts.get(role) || 0) + 1);
      });
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const stateOptions = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      if (!r.state) return;
      if (locCountry && r.country !== locCountry) return;
      counts.set(r.state, (counts.get(r.state) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [rows, locCountry]);

  const cityOptions = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      if (!r.city) return;
      if (locCountry && r.country !== locCountry) return;
      if (locState && r.state !== locState) return;
      counts.set(r.city, (counts.get(r.city) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [rows, locCountry, locState]);

  const activeLocationCount = [locCountry, locState, locCity].filter(
    Boolean,
  ).length;

  const filtered = useMemo(() => {
    let out = [...rows];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (a) =>
          a.displayName.toLowerCase().includes(q) ||
          (a.email || "").toLowerCase().includes(q),
      );
    }

    if (statusFilter !== "All Status") {
      out = out.filter((a) => a.status === statusFilter);
    }

    if (expFilter !== "Any Experience") {
      const opt = EXPERIENCE_FILTER_OPTIONS.find((o) => o.label === expFilter);
      if (opt) {
        out = out.filter((a) => {
          if (opt.type === "Fresher") return a.experienceType === "Fresher";
          return (
            a.experienceType === opt.type &&
            a.experienceYears >= opt.min &&
            a.experienceYears < opt.max
          );
        });
      }
    }

    if (roleFilter !== "All Roles") {
      out = out.filter((a) => a.roles.includes(roleFilter));
    }

    if (locCountry) out = out.filter((a) => a.country === locCountry);
    if (locState) out = out.filter((a) => a.state === locState);
    if (locCity) out = out.filter((a) => a.city === locCity);

    out.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.displayName.localeCompare(b.displayName);
          break;
        case "applicationsCount":
          cmp = (a.applicationsCount || 0) - (b.applicationsCount || 0);
          break;
        case "status":
          cmp = (a.status || "").localeCompare(b.status || "");
          break;
        case "createdAt":
        default:
          cmp = dateMs(a.createdAt) - dateMs(b.createdAt);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return out;
  }, [
    rows,
    search,
    statusFilter,
    roleFilter,
    expFilter,
    locCountry,
    locState,
    locCity,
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
    roleFilter,
    expFilter,
    locCountry,
    locState,
    locCity,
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
    if (pageRows.every((a) => selected.has(a.id))) {
      setSelected((prev) => {
        const next = new Set(prev);
        pageRows.forEach((a) => next.delete(a.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        pageRows.forEach((a) => next.add(a.id));
        return next;
      });
    }
  };

  const handleBlock = async (id) => {
    if (
      !window.confirm(
        "Block this applicant? They won't be able to apply to jobs.",
      )
    ) {
      return;
    }
    try {
      await updateDoc(doc(db, "users", id), { blocked: true });
      setApplicants((prev) =>
        prev.map((a) => (a.id === id ? { ...a, blocked: true } : a)),
      );
    } catch (err) {
      console.error("Error blocking applicant:", err);
    }
  };

  const handleUnblock = async (id) => {
    try {
      await updateDoc(doc(db, "users", id), { blocked: false });
      setApplicants((prev) =>
        prev.map((a) => (a.id === id ? { ...a, blocked: false } : a)),
      );
    } catch (err) {
      console.error("Error unblocking applicant:", err);
    }
  };

  const selectedIds = Array.from(selected);

  const handleBulkBlock = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Block ${selectedIds.length} applicant(s)?`)) return;
    setBulkWorking(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          updateDoc(doc(db, "users", id), { blocked: true }),
        ),
      );
      setApplicants((prev) =>
        prev.map((a) => (selected.has(a.id) ? { ...a, blocked: true } : a)),
      );
      setSelected(new Set());
    } catch (err) {
      console.error("Error bulk blocking applicants:", err);
    } finally {
      setBulkWorking(false);
    }
  };

  const handleBulkUnblock = async () => {
    if (selectedIds.length === 0) return;
    setBulkWorking(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          updateDoc(doc(db, "users", id), { blocked: false }),
        ),
      );
      setApplicants((prev) =>
        prev.map((a) => (selected.has(a.id) ? { ...a, blocked: false } : a)),
      );
      setSelected(new Set());
    } catch (err) {
      console.error("Error bulk unblocking applicants:", err);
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
    pageRows.length > 0 && pageRows.every((a) => selected.has(a.id));

  const hasActiveFilters =
    search.trim() ||
    statusFilter !== "All Status" ||
    roleFilter !== "All Roles" ||
    expFilter !== "Any Experience" ||
    activeLocationCount > 0;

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
                  Applicants &amp; Talent Pool
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  <Sparkles size={11} />
                  Candidate Directory
                </span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                Filter candidates by role, experience, and location, or inspect
                their public profiles and applications.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Total Applicants
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.total}
                </p>
                <p className="text-[11px] font-medium text-black/45 mt-1">
                  Registered talent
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
                  Active Profiles
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.active}
                </p>
                <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                  Eligible to apply
                </p>
              </div>
              <MiniSparkline values={[32, 54, 68, 86, 100]} color="#10b981" />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Total Applications
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.totalApps}
                </p>
                <p
                  className="text-[11px] font-semibold mt-1"
                  style={{ color: BRAND_BLUE }}
                >
                  Submitted across portal
                </p>
              </div>
              <MiniSparkline
                values={[24, 48, 52, 79, 95]}
                color={BRAND_BLUE}
              />
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-black/45">
                  Blocked Users
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-1.5">
                  {loading ? "—" : metrics.blocked}
                </p>
                <p className="text-[11px] font-semibold text-rose-600 mt-1">
                  Suspended accounts
                </p>
              </div>
              <MiniSparkline values={[18, 15, 22, 12, 10]} color="#e11d48" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-black/60">
                <SlidersHorizontal size={13} style={{ color: BRAND_BLUE }} />
                <span>Filter Talent Pool</span>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("All Status");
                    setRoleFilter("All Roles");
                    setExpFilter("Any Experience");
                    setLocCountry("");
                    setLocState("");
                    setLocCity("");
                  }}
                  className="text-xs font-extrabold hover:underline cursor-pointer"
                  style={{ color: BRAND_BLUE }}
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                <option value="All Roles">All Roles ({rows.length})</option>
                {roleOptions.map(([role, count]) => (
                  <option key={role} value={role}>
                    {role} ({count})
                  </option>
                ))}
              </select>

              <select
                value={expFilter}
                onChange={(e) => setExpFilter(e.target.value)}
                className="bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold text-[#000000] focus:outline-none focus:border-[#3B82F6] cursor-pointer"
              >
                {EXPERIENCE_FILTER_OPTIONS.map((o) => (
                  <option key={o.label} value={o.label}>
                    {o.label}
                  </option>
                ))}
              </select>

              <div className="relative">
                <button
                  onClick={() => setShowLocationPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2 text-xs font-bold text-[#000000] hover:border-[#3B82F6] cursor-pointer whitespace-nowrap"
                >
                  <MapPin size={13} style={{ color: BRAND_BLUE }} />
                  Location
                  {activeLocationCount > 0 && (
                    <span
                      className="text-[10px] font-extrabold text-white rounded-full w-4 h-4 flex items-center justify-center"
                      style={{ backgroundColor: BRAND_BLUE }}
                    >
                      {activeLocationCount}
                    </span>
                  )}
                </button>

                {showLocationPicker && (
                  <div
                    className="absolute left-0 sm:right-0 sm:left-auto z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-black/15 shadow-xl p-4 flex flex-col gap-3"
                    onMouseLeave={() => setShowLocationPicker(false)}
                  >
                    <div>
                      <p className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1">
                        Country
                      </p>
                      <select
                        value={locCountry}
                        onChange={(e) => {
                          setLocCountry(e.target.value);
                          setLocState("");
                          setLocCity("");
                        }}
                        className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer"
                      >
                        <option value="">All Countries ({rows.length})</option>
                        {countryOptions.map(([c, count]) => (
                          <option key={c} value={c}>
                            {c} ({count})
                          </option>
                        ))}
                      </select>
                    </div>

                    {stateOptions.length > 0 && (
                      <div>
                        <p className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1">
                          State
                        </p>
                        <select
                          value={locState}
                          onChange={(e) => {
                            setLocState(e.target.value);
                            setLocCity("");
                          }}
                          className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer"
                        >
                          <option value="">All States</option>
                          {stateOptions.map(([s, count]) => (
                            <option key={s} value={s}>
                              {s} ({count})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <p className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1">
                        City
                      </p>
                      <select
                        value={locCity}
                        onChange={(e) => setLocCity(e.target.value)}
                        className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl px-2.5 py-2 text-xs font-bold cursor-pointer"
                      >
                        <option value="">All Cities</option>
                        {cityOptions.map(([c, count]) => (
                          <option key={c} value={c}>
                            {c} ({count})
                          </option>
                        ))}
                      </select>
                    </div>

                    {activeLocationCount > 0 && (
                      <button
                        onClick={() => {
                          setLocCountry("");
                          setLocState("");
                          setLocCity("");
                        }}
                        className="text-xs font-extrabold text-rose-600 self-start cursor-pointer"
                      >
                        Clear location filter
                      </button>
                    )}
                  </div>
                )}
              </div>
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
                {selected.size} applicant{selected.size > 1 ? "s" : ""} selected
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleBulkUnblock}
                  disabled={bulkWorking}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 disabled:opacity-50 transition cursor-pointer"
                >
                  <ShieldCheck size={13} />
                  Unblock
                </button>
                <button
                  onClick={handleBulkBlock}
                  disabled={bulkWorking}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 transition cursor-pointer"
                >
                  <Ban size={13} />
                  Block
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
                  Registered Applicants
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
                  placeholder="Search by name or email..."
                  className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2 text-xs font-semibold text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  Loading applicants…
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center text-xs font-bold text-black/45">
                  No applicants match your filters.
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
                          label="Applicant"
                          field="name"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Applications"
                          field="applicationsCount"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-4 py-3.5 text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                          Role &amp; Location
                        </th>
                        <SortHeader
                          label="Status"
                          field="status"
                          sortField={sortField}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Joined Date"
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
                      {pageRows.map((applicant) => (
                        <tr
                          key={applicant.id}
                          className="hover:bg-[#FCFCFA] transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={selected.has(applicant.id)}
                              onChange={() => toggleSelect(applicant.id)}
                              className="w-4 h-4 rounded border-black/25 accent-[#3B82F6] cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-[#000000] text-[#FCFCFA] font-extrabold text-xs flex items-center justify-center shrink-0">
                                {initials(applicant.displayName)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold text-[#000000] text-[13.5px] truncate">
                                  {applicant.displayName}
                                </p>
                                <p className="text-[11px] font-medium text-black/45 truncate">
                                  {applicant.email || "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <RadialAppRing
                                count={applicant.applicationsCount}
                                max={metrics.maxApps}
                              />
                              <span className="text-[11px] font-bold text-black/45">
                                {applicant.applicationsCount === 1
                                  ? "app"
                                  : "apps"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {applicant.roles[0] ? (
                                <span
                                  className="text-[11px] font-extrabold px-2 py-0.5 rounded-md"
                                  style={{
                                    backgroundColor: "#3B82F614",
                                    color: BRAND_BLUE,
                                  }}
                                >
                                  {applicant.roles[0]}
                                </span>
                              ) : (
                                <span className="text-xs text-black/40">—</span>
                              )}
                              {(applicant.city || applicant.country) && (
                                <span className="text-[11px] font-semibold text-black/50">
                                  {[applicant.city, applicant.country]
                                    .filter(Boolean)
                                    .join(", ")}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${STATUS_PILL[applicant.status] ||
                                "bg-black/5 text-black/65 border-black/10"
                                }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[applicant.status] || "bg-black/40"
                                  }`}
                              />
                              {applicant.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums">
                            {formatDate(applicant.createdAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setViewing(applicant)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#000000] text-[#FCFCFA] text-xs font-extrabold hover:bg-black/85 transition cursor-pointer"
                              >
                                <Eye size={12} />
                                Inspect
                              </button>
                              <a
                                href={`/dashboard/${applicant.profileSlug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="View public profile"
                                className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl border transition cursor-pointer"
                                style={{
                                  backgroundColor: "#3B82F614",
                                  color: BRAND_BLUE,
                                  borderColor: "#3B82F633",
                                }}
                              >
                                <ExternalLink size={12} />
                                Profile
                              </a>
                              {applicant.status === "Blocked" ? (
                                <button
                                  onClick={() => handleUnblock(applicant.id)}
                                  className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 transition cursor-pointer"
                                >
                                  <ShieldCheck size={12} />
                                  Unblock
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleBlock(applicant.id)}
                                  title="Block applicant"
                                  className="w-8 h-8 rounded-xl flex items-center justify-center text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 transition cursor-pointer"
                                >
                                  <Ban size={13} />
                                </button>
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

      {viewing && (
        <ApplicantViewModal
          applicant={viewing}
          onClose={() => setViewing(null)}
          onBlock={() => {
            handleBlock(viewing.id);
            setViewing((v) =>
              v ? { ...v, blocked: true, status: "Blocked" } : v,
            );
          }}
          onUnblock={() => {
            handleUnblock(viewing.id);
            setViewing((v) =>
              v ? { ...v, blocked: false, status: "Active" } : v,
            );
          }}
        />
      )}
    </div>
  );
}

function ApplicantViewModal({ applicant, onClose, onBlock, onUnblock }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4 py-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-black/10 bg-[#FCFCFA] flex items-center justify-between shrink-0">
          <h2 className="text-base font-extrabold text-[#000000]">
            {applicant.displayName}&apos;s Applications
          </h2>
          <div className="flex items-center gap-2">
            <a
              href={`/dashboard/${applicant.profileSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border transition cursor-pointer"
              style={{
                backgroundColor: "#3B82F614",
                color: BRAND_BLUE,
                borderColor: "#3B82F633",
              }}
            >
              <ExternalLink size={12} />
              View profile
            </a>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-black/55 hover:bg-black/5 transition cursor-pointer"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#FCFCFA] px-4 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#000000] text-[#FCFCFA] font-extrabold text-sm flex items-center justify-center shrink-0">
                {initials(applicant.displayName)}
              </div>
              <div className="min-w-0">
                <p className="font-extrabold text-[#000000] text-sm truncate">
                  {applicant.displayName}
                </p>
                <p className="text-xs font-medium text-black/55 flex items-center gap-1.5 truncate mt-0.5">
                  <Mail size={12} style={{ color: BRAND_BLUE }} />
                  {applicant.email || "—"}
                </p>
              </div>
            </div>
            <span
              className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border shrink-0 ${STATUS_PILL[applicant.status] ||
                "bg-black/5 text-black/65 border-black/10"
                }`}
            >
              {applicant.status}
            </span>
          </div>

          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45 mb-2.5">
              Applications ({applicant.applicationsList?.length || 0})
            </p>

            {applicant.applicationsList &&
              applicant.applicationsList.length > 0 ? (
              <div className="space-y-2">
                {applicant.applicationsList.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#FCFCFA] px-4 py-3"
                  >
                    <div>
                      <p className="font-extrabold text-[#000000] text-xs">
                        {app.jobTitle || "Untitled role"}
                      </p>
                      <p className="text-[11px] font-medium text-black/50 mt-0.5">
                        {app.companyName || "—"} · {formatDate(app.appliedAt)}
                      </p>
                    </div>
                    <span
                      className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${APPLICATION_STATUS_PILL[app.status] ||
                        "bg-black/5 text-black/65 border-black/10"
                        }`}
                    >
                      {app.status || "Applied"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs font-medium text-black/45">
                No applications yet.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-black/10 bg-[#FCFCFA] shrink-0">
          {applicant.status === "Blocked" ? (
            <button
              onClick={onUnblock}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition cursor-pointer"
            >
              <ShieldCheck size={14} />
              Unblock applicant
            </button>
          ) : (
            <button
              onClick={onBlock}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-2 rounded-xl text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
            >
              <Ban size={14} />
              Block applicant
            </button>
          )}
        </div>
      </div>
    </div>
  );
}