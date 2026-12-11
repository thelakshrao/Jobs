"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import DetailSectionsView from "@/components/jobs/DetailSectionsView";
import { auth, db } from "@/lib/firebase";
import { collection, query, where, getDocs, deleteDoc, doc, updateDoc, getDoc } from "firebase/firestore";
import { canDeleteJob, canUpdateJobStatus } from "@/lib/employerRoles";
import {
  Plus, MapPin, ChevronDown, X, Star, Trash2, FileEdit, Pencil, Search, Briefcase, HardHat, Eye,
  Filter, Calendar, ExternalLink, UserCheck, Phone, LayoutList, Columns3, ArrowUpRight,
} from "lucide-react";
import { CURRENCIES } from "@/app/employer/dashboard/create-job/constants";

const STATUS_OPTIONS = ["Draft", "Open", "Paused", "Closed"];
const STATUS_CONFIG = {
  Open: { dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  Paused: { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 border-amber-200" },
  Closed: { dot: "bg-neutral-400", pill: "bg-neutral-100 text-neutral-700 border-neutral-200" },
  Draft: { dot: "bg-neutral-400", pill: "bg-neutral-100 text-neutral-600 border-neutral-200" },
};
const TABS = ["All", "Open", "Paused", "Closed", "Draft"];
const BOARD_COLUMNS = ["Open", "Paused", "Draft", "Closed"];
const TRACKS = [
  { id: "professional", label: "Office & Professional", hint: "Corporate roles", icon: Briefcase },
  { id: "skilled", label: "Skilled Workers", hint: "Drivers, cooks, labour…", icon: HardHat },
];
const today = new Date().toISOString().split("T")[0];
const toIso = (v) => (v?.toDate ? v.toDate().toISOString() : v);
const grab = (col, field, id) =>
  getDocs(query(collection(db, col), where(field, "==", id))).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() })));

// Old "projects" documents, reshaped so the rest of this page treats them like skilled jobs.
const fromProject = (p) => ({
  ...p, legacy: true, hiringTrack: "skilled", createdAt: toIso(p.createdAt),
  status: p.deadline && p.deadline < today ? "Closed" : "Open",
  location: [p.location, p.state].filter(Boolean).join(", "), workType: "On-site", type: p.workType,
  vacancies: p.workersRequired, department: p.work, industry: p.projectType, targetCountry: p.country,
  payStructure: p.rateType === "On Discussion" ? "Negotiable" : "Fixed", fixedSalary: p.rateAmount, salaryUnit: p.rateType,
  applicationDeadline: p.deadline, urgency: p.urgent ? "Urgent" : "Medium",
});

function formatDateWithYear(val) {
  if (!val) return "—";
  const d = val?.toDate ? val.toDate() : new Date(val);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function getDeadlineMeta(str) {
  if (!str) return { formatted: "No deadline", badge: null };
  const target = new Date(str);
  if (Number.isNaN(target.getTime())) return { formatted: str, badge: null };
  const formatted = formatDateWithYear(target);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const d = Math.ceil((target - now) / 864e5);
  return { formatted, badge: d < 0 ? "Expired" : d === 0 ? "Closes today" : d === 1 ? "1 day left" : `${d} days left` };
}

function buildPipelineStats(apps = []) {
  const c = { Applied: 0, Shortlisted: 0, Interview: 0, Hired: 0 };
  apps.forEach((a) => {
    const st = (a.status || "Applied").toLowerCase();
    if (st.includes("hire")) c.Hired++;
    else if (st.includes("interview")) c.Interview++;
    else if (st.includes("shortlist")) c.Shortlisted++;
    else if (!st.includes("reject")) c.Applied++;
  });
  const avatars = apps.slice(0, 4).map((a) => ({ name: a.applicantName || a.name || "Applicant", photo: a.applicantPhoto || a.photoURL || "" }));
  return { ...c, total: apps.length, avatars };
}

function PostingTypeBadge({ job }) {
  const mode = job.legacy ? "legacy" : job.postingMode;
  if (!mode || mode === "own") return null;
  const Icon = mode === "external" ? ExternalLink : UserCheck;
  return (
    <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-md border bg-[#FCFCFA] text-[#4A4A48] border-[#ECECE7]">
      {mode !== "legacy" && <Icon size={10} />}
      {mode === "legacy" ? "Legacy" : mode === "external" ? "External" : "Referral"}
    </span>
  );
}

function PostingTypeDetail({ job }) {
  if (!job.postingMode || job.postingMode === "own") return null;
  const isExt = job.postingMode === "external";
  const Icon = isExt ? ExternalLink : UserCheck;
  return (
    <div className="rounded-xl border border-[#ECECE7] bg-[#FCFCFA] px-4 py-3 mb-5">
      <div className="flex items-center gap-2 mb-1">
        <Icon size={13} className="text-[#4A4A48]" />
        <p className="text-[11px] font-semibold text-[#4A4A48] uppercase tracking-wider">{isExt ? "External Listing" : "Referral Post"}</p>
      </div>
      <p className="text-sm font-semibold text-[#0A0A0A]">{(isExt ? job.externalCompanyName : job.referralCompanyName) || job.companyName || "—"}</p>
      {isExt && job.externalCareerUrl && <a href={job.externalCareerUrl} target="_blank" rel="noreferrer" className="text-xs text-[#3B82F6] hover:underline break-all mt-1 inline-block">{job.externalCareerUrl}</a>}
      {!isExt && job.referralContactName && <p className="text-xs text-[#4A4A48] mt-1">Contact: {job.referralContactName}</p>}
      {!isExt && job.referralContactPhone && <p className="text-xs text-[#4A4A48] flex items-center gap-1 mt-0.5"><Phone size={10} /> {job.referralContactPhone}</p>}
    </div>
  );
}

export default function PostedJobs() {
  const [jobs, setJobs] = useState([]);
  const [appsByJob, setAppsByJob] = useState({});
  const [loading, setLoading] = useState(true);
  const [track, setTrack] = useState("professional");
  const [viewMode, setViewMode] = useState("list");
  const [activeTab, setActiveTab] = useState("All");
  const [titleSearch, setTitleSearch] = useState("");
  const [locationSearch, setLocationSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [starredOnly, setStarredOnly] = useState(false);
  const [openFilter, setOpenFilter] = useState(null);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [statusDropdown, setStatusDropdown] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [sheetJob, setSheetJob] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [companyRole, setCompanyRole] = useState("Owner");

  useEffect(() => auth.onAuthStateChanged(async (user) => {
    if (!user) return;
    setCurrentUser(user);
    try {
      const emp = (await getDoc(doc(db, "employers", user.uid))).data() || null;
      const companyId = emp?.companyId || user.uid;
      setCompanyRole(emp?.companyRole || "Owner");

      const [jobDocs, projDocs] = await Promise.all([grab("jobs", "employerUid", companyId), grab("projects", "employerUid", companyId)]);
      const loaded = [...jobDocs.map((j) => ({ ...j, hiringTrack: j.hiringTrack || "professional" })), ...projDocs.map(fromProject)];

      const by = (col, field, id) => grab(col, field, id).catch(() => []);

      // Everything this employer has received, so project applications are found
      // whichever field links them (jobId or projectId)
      const [poolA, poolP] = await Promise.all([
        by("applications", "employerUid", companyId),
        by("projectApplications", "employerUid", companyId),
      ]);
      const pool = [...poolA, ...poolP];

      const apps = await Promise.all(loaded.map(async (j) => {
        const direct = j.legacy
          ? (await Promise.all([by("applications", "projectId", j.id), by("applications", "jobId", j.id), by("projectApplications", "projectId", j.id)])).flat()
          : await by("applications", "jobId", j.id);
        const fromPool = pool.filter((a) => a.jobId === j.id || a.projectId === j.id);
        return [j.id, [...new Map([...direct, ...fromPool].map((a) => [a.id, a])).values()]];
      }));
      setAppsByJob(Object.fromEntries(apps));

      const expired = (j) => !j.legacy && j.status === "Open" && j.applicationDeadline && j.applicationDeadline < today;
      await Promise.all(loaded.filter(expired).map((j) =>
        updateDoc(doc(db, "jobs", j.id), { status: "Closed", updatedAt: new Date().toISOString() }).catch(() => { })));

      setJobs(loaded.map((j) => (expired(j) ? { ...j, status: "Closed" } : j)).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
    } catch (err) {
      console.error("Error fetching jobs:", err);
    } finally {
      setLoading(false);
    }
  }), []);

  const list = jobs.filter((j) => j.hiringTrack === track);
  // For legacy projects, fall back to the project's own `applicants` counter if the lookup found nothing
  const appCount = (j) => appsByJob[j.id]?.length || (j.legacy ? Number(j.applicants) || 0 : 0);
  const countBy = (s) => list.filter((j) => j.status === s).length;
  const daysLeft = (j) => Math.ceil((new Date(j.applicationDeadline) - new Date()) / 864e5);

  useEffect(() => {
    setSelectedJob(list.find((j) => j.status === "Open") || list[0] || null);
    setActiveTab("All");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, jobs.length]);

  useEffect(() => {
    document.body.style.overflow = sheetJob ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [sheetJob]);

  const handleDeleteConfirmed = async () => {
    const job = jobs.find((j) => j.id === deleteConfirm);
    if (!job) return;
    if (!canDeleteJob(companyRole)) { alert("Only Owners and Admins have permission to delete jobs."); setDeleteConfirm(null); return; }
    setDeleting(true);
    try {
      await deleteDoc(doc(db, job.legacy ? "projects" : "jobs", job.id));
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      setSheetJob(null);
      setDeleteConfirm(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = async (jobId, newStatus) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!canUpdateJobStatus(companyRole, job, currentUser?.uid)) { alert("You only have permission to change status for jobs you posted."); setStatusDropdown(null); return; }
    await updateDoc(doc(db, "jobs", jobId), { status: newStatus, updatedAt: new Date().toISOString(), ...(newStatus === "Open" ? { publishedAt: new Date().toISOString() } : {}) });
    const patch = (j) => (j?.id === jobId ? { ...j, status: newStatus } : j);
    setJobs((prev) => prev.map(patch));
    setSelectedJob(patch);
    setSheetJob(patch);
    setStatusDropdown(null);
  };

  const filtered = list.filter((job) => {
    const diff = (new Date() - new Date(job.createdAt)) / 864e5;
    return (activeTab === "All" || job.status === activeTab)
      && (!titleSearch || job.title?.toLowerCase().includes(titleSearch.toLowerCase()))
      && (!locationSearch || job.location?.toLowerCase().includes(locationSearch.toLowerCase()))
      && (!starredOnly || job.starred === true)
      && (!dateFilter || !job.createdAt || (dateFilter === "Today" ? diff < 1 : dateFilter === "Last 7 days" ? diff <= 7 : diff <= 30));
  });

  const handleFilterOpen = (name, btnEl, width) => {
    if (openFilter === name) { setOpenFilter(null); return; }
    const r = btnEl.getBoundingClientRect();
    setDropdownStyle(window.innerWidth - r.left < width
      ? { position: "fixed", top: r.bottom + 8, right: window.innerWidth - r.right, left: "auto" }
      : { position: "fixed", top: r.bottom + 8, left: r.left, right: "auto" });
    setOpenFilter(name);
  };

  const formatSalary = (job) => {
    const code = job.currencies?.[0] || "INR";
    const sym = CURRENCIES.find((c) => c.code === code)?.symbol || code;
    const unit = job.salaryUnit || "";
    if (job.payStructure === "Negotiable") return "Negotiable";
    if (job.payStructure === "Salary Range" && job.salaryMin && job.salaryMax) return `${sym} ${Number(job.salaryMin).toLocaleString()} – ${sym} ${Number(job.salaryMax).toLocaleString()} ${unit}`.trim();
    if (job.payStructure === "Fixed" && job.fixedSalary) return `${sym} ${Number(job.fixedSalary).toLocaleString()} ${unit}`.trim();
    if (job.payStructure === "Hourly" && job.hourlyRate) return `${sym} ${job.hourlyRate} / hr`;
    return "—";
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-[#3B82F6] border-t-transparent rounded-full animate-spin" /></div>;

  const hasFilters = titleSearch || locationSearch || dateFilter || starredOnly;
  const postHref = `/employer/dashboard/create-job?track=${track}`;
  const statTiles = [
    { label: "Active Jobs", value: countBy("Open"), hint: "Currently live" },
    { label: "Total Applicants", value: list.reduce((s, j) => s + appCount(j), 0), hint: track === "skilled" ? "Skilled-worker posts" : "Office & professional posts" },
    { label: "Drafts", value: countBy("Draft"), hint: "Ready to publish" },
    { label: "Closing Soon", value: list.filter((j) => j.status === "Open" && j.applicationDeadline && daysLeft(j) >= 0 && daysLeft(j) <= 14).length, hint: "Within 14 days" },
  ];

  const renderDetailBody = (job) => {
    const dm = getDeadlineMeta(job.applicationDeadline);
    const pipe = buildPipelineStats(appsByJob[job.id] || []);
    const n = Math.max(pipe.total, appCount(job));
    const stages = ["Applied", "Shortlisted", "Interview", "Hired"].map((label) => ({ label, count: pipe[label] }));
    const pct = n > 0 ? Math.min(100, Math.round(((pipe.Shortlisted + pipe.Interview * 2 + pipe.Hired * 3) / (n * 3)) * 100)) : 0;
    const isSk = job.hiringTrack === "skilled", k = job.skilled || {};
    const roleRows = isSk ? [
      ["Worker Type", k.workerType || job.department || "—"], ["Type of Work", job.type || job.jobType || "—"], ["Location", job.location || "—"],
      ["Workers Needed", job.vacancies || "—"], ["Shift", k.shift || "—"], ["Duration", k.duration || "—"],
      ["Experience", k.experience || "—"], ["Documents", k.documents?.join(", ") || "—"], ["Urgency", job.urgency || "—"],
    ] : [
      ["Location", job.location || "—"], ["Job Type", job.type || job.jobType || "—"], ["Work Mode", job.workType || "—"],
      ["Vacancies", job.vacancies || "—"], ["Experience", job.experienceLevel || "—"], ["Department", job.department || "—"],
      ["Industry", job.industry || "—"], ["Urgency", job.urgency || "—"], ["Target Country", job.targetCountry || "—"], ["Language", job.language || "—"],
    ];
    const timelineRows = [
      ["Posted Date", formatDateWithYear(job.createdAt)], ["Application Deadline", dm.formatted],
      ...(job.jobStartDate ? [["Expected Start Date", formatDateWithYear(job.jobStartDate)]] : []),
    ];
    const perks = isSk ? k.facilities : job.perks;
    const Rows = ({ rows, last }) => (
      <div className={`divide-y divide-[#ECECE7] border-t border-b border-[#ECECE7] ${last ? "mb-5" : ""}`}>
        {rows.map(([l, v]) => (
          <div key={l} className="py-2 flex items-center justify-between gap-4 text-[13px]">
            <span className="text-[#4A4A48]">{l}</span><span className="font-medium text-[#0A0A0A] text-right">{v}</span>
          </div>
        ))}
      </div>
    );
    const label = "text-[11px] font-semibold uppercase tracking-wider text-[#4A4A48] block";

    return (
      <>
        <PostingTypeDetail job={job} />
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-5">
          <div className="rounded-xl bg-[#FCFCFA] border border-[#ECECE7] p-3.5">
            <span className={label}>Applicants</span>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-xl font-semibold text-[#0A0A0A]">{n}</span>
              {pipe.avatars.length > 0 && (
                <div className="flex -space-x-2">
                  {pipe.avatars.map((a, i) => a.photo
                    ? <img key={i} src={a.photo} alt={a.name} className="w-6 h-6 rounded-full object-cover border-2 border-white" />
                    : <span key={i} className="w-6 h-6 rounded-full bg-[#0A0A0A] text-white text-[10px] font-semibold flex items-center justify-center border-2 border-white">{a.name[0]}</span>)}
                </div>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-[#FCFCFA] border border-[#ECECE7] p-3.5">
            <span className={label}>{isSk ? "Pay" : "Compensation"}</span>
            <p className="text-[14px] font-semibold text-[#0A0A0A] mt-2 truncate">{formatSalary(job)}</p>
          </div>
          <div className="rounded-xl bg-[#FCFCFA] border border-[#ECECE7] p-3.5">
            <span className={label}>Deadline</span>
            <p className="text-[14px] font-semibold text-[#0A0A0A] mt-2">{dm.badge || dm.formatted}</p>
            {dm.badge && <p className="text-[11px] text-[#4A4A48] mt-0.5">{dm.formatted}</p>}
          </div>
          <div className="rounded-xl bg-[#FCFCFA] border border-[#ECECE7] p-3.5 flex flex-col justify-between">
            <span className={label}>Next Action</span>
            <Link
              href={job.legacy
                ? `/employer/dashboard/applicants?tab=projects&projectId=${job.id}`
                : `/employer/dashboard/applicants?jobId=${job.id}`}
              className="mt-2 inline-flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-lg bg-[#3B82F6] hover:bg-[#0A0A0A] text-white text-xs font-semibold transition-colors no-underline">
              View applicants ({n}) <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        <div className="rounded-xl bg-[#FCFCFA] border border-[#ECECE7] p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#0A0A0A]">Hiring Pipeline</span>
            <span className="text-xs font-medium text-[#4A4A48]">{n > 0 ? `${pct}% progressed` : "Awaiting applicants"}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#ECECE7] overflow-hidden mb-3">
            <div className="h-full bg-[#3B82F6] rounded-full transition-all duration-300" style={{ width: `${Math.max(n > 0 ? 12 : 0, pct)}%` }} />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {stages.map((s) => (
              <div key={s.label} className="bg-white rounded-lg py-2 px-2 border border-[#ECECE7]">
                <p className="text-sm font-semibold text-[#0A0A0A]">{s.count}</p>
                <p className="text-[11px] text-[#4A4A48]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <h4 className="text-[11.5px] font-semibold text-[#0A0A0A] uppercase tracking-wider mb-2.5">{isSk ? "Work Details" : "Role Details"}</h4>
            <Rows rows={roleRows} />
          </div>
          <div>
            <h4 className="text-[11.5px] font-semibold text-[#0A0A0A] uppercase tracking-wider mb-2.5 flex items-center gap-1.5"><Calendar size={13} className="text-[#4A4A48]" />Timeline</h4>
            <Rows rows={timelineRows} last />
            {perks?.length > 0 && (
              <div>
                <h4 className="text-[11.5px] font-semibold text-[#0A0A0A] uppercase tracking-wider mb-2">{isSk ? "Provided" : "Perks & Benefits"}</h4>
                <div className="flex flex-wrap gap-1.5">
                  {perks.map((p) => <span key={p} className="text-xs px-3 py-1 bg-[#FCFCFA] text-[#0A0A0A] rounded-lg border border-[#ECECE7]">{p}</span>)}
                </div>
              </div>
            )}
          </div>
        </div>

        {!job.legacy && (
          <div className="text-[#0A0A0A] [&_h1]:!text-[#0A0A0A] [&_h2]:!text-[#0A0A0A] [&_h3]:!text-[#0A0A0A] [&_h4]:!text-[#0A0A0A] [&_p]:!text-[#0A0A0A] [&_li]:!text-[#0A0A0A] [&_span]:!text-[#0A0A0A]">
            <DetailSectionsView job={job} variant="posted" />
          </div>
        )}
      </>
    );
  };

  // Status pill (dropdown for real jobs, plain pill for legacy projects)
  const StatusControl = ({ job }) => {
    const cfg = STATUS_CONFIG[job.status] || STATUS_CONFIG.Draft;
    const pill = `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${cfg.pill}`;
    if (job.legacy) return <span className={pill}><span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />{job.status}</span>;
    return (
      <div className="relative">
        <button onClick={(e) => { e.stopPropagation(); setStatusDropdown(statusDropdown === job.id ? null : job.id); }} className={`${pill} cursor-pointer`}>
          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />{job.status}
          <ChevronDown size={11} className={statusDropdown === job.id ? "rotate-180 transition-transform" : "transition-transform"} />
        </button>
        {statusDropdown === job.id && (
          <div className="absolute right-0 top-9 z-50 bg-white rounded-xl shadow-xl border border-[#ECECE7] p-1 min-w-32">
            {STATUS_OPTIONS.filter((s) => s !== job.status).map((s) => (
              <button key={s} onClick={() => handleStatusChange(job.id, s)} className="w-full text-left flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-[#FCFCFA] text-[#0A0A0A] cursor-pointer">
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[s].dot}`} />{s}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="px-4 sm:px-8 pt-3 pb-6" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      {/* Office / Skilled switch: changes the whole dashboard below */}
      <div className="inline-flex bg-white border border-[#ECECE7] rounded-2xl p-1 mb-5 max-w-full overflow-x-auto">
        {TRACKS.map((t) => {
          const on = track === t.id;
          return (
            <button key={t.id} onClick={() => setTrack(t.id)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-left transition-colors cursor-pointer whitespace-nowrap ${on ? "bg-[#0A0A0A] text-white" : "text-[#4A4A48] hover:text-[#0A0A0A]"}`}>
              <t.icon size={16} />
              <span>
                <span className="block text-[13px] font-semibold leading-tight">{t.label}</span>
                <span className={`block text-[11px] ${on ? "text-white/70" : "text-[#4A4A48]"}`}>{t.hint} · {jobs.filter((j) => j.hiringTrack === t.id).length}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        {statTiles.map((t) => (
          <div key={t.label} className="bg-white rounded-2xl border border-[#ECECE7] px-5 py-4 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
            <p className="text-[12px] font-semibold text-[#4A4A48]">{t.label}</p>
            <p className="text-2xl sm:text-[28px] font-semibold text-[#0A0A0A] mt-1 leading-tight">{t.value}</p>
            <p className="text-[11.5px] text-[#4A4A48] mt-1">{t.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Posted Jobs</h2>
          <span className="text-xs font-medium text-[#4A4A48]">{list.length > 0 ? `${filtered.length} of ${list.length}` : "0 listings"}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center bg-white border border-[#ECECE7] rounded-xl p-1">
            {[["list", LayoutList, "List"], ["board", Columns3, "Board"]].map(([m, Icon, text]) => (
              <button key={m} type="button" onClick={() => { setViewMode(m); setActiveTab("All"); }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${viewMode === m ? "bg-[#0A0A0A] text-white" : "text-[#4A4A48] hover:text-[#0A0A0A]"}`}>
                <Icon size={13} />{text}
              </button>
            ))}
          </div>
          <Link href={postHref} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-[#0A0A0A] text-white text-[13px] font-semibold transition-colors no-underline">
            <Plus size={15} />Post a Job
          </Link>
        </div>
      </div>

      {viewMode === "list" && (
        <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {TABS.map((tab) => {
            const on = activeTab === tab, cfg = STATUS_CONFIG[tab];
            return (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] border transition-colors whitespace-nowrap cursor-pointer ${on ? "bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold" : "bg-white text-[#4A4A48] border-[#ECECE7] hover:text-[#0A0A0A]"}`}>
                {cfg?.dot && <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />}
                <span>{tab}</span>
                <span className={`text-[11px] px-1.5 py-0.2 rounded-md ${on ? "bg-white/20 text-white" : "bg-[#FCFCFA] text-[#0A0A0A]"}`}>{tab === "All" ? list.length : countBy(tab)}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2.5 mb-5 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        {[[Search, "Search job title…", titleSearch, setTitleSearch, "w-56"], [MapPin, "Location…", locationSearch, setLocationSearch, "w-44"]].map(([Icon, ph, val, fn, w]) => (
          <div key={ph} className="relative shrink-0">
            <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A4A48]" />
            <input type="text" placeholder={ph} value={val} onChange={(e) => fn(e.target.value)}
              className={`pl-8.5 pr-3.5 py-2 text-[13px] text-[#0A0A0A] bg-white border border-[#ECECE7] focus:border-[#3B82F6] rounded-xl outline-none ${w} placeholder:text-[#4A4A48]`} />
          </div>
        ))}
        <button onClick={(e) => handleFilterOpen("date", e.currentTarget, 176)}
          className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[13px] transition-colors cursor-pointer ${openFilter === "date" || dateFilter ? "border-[#0A0A0A] text-[#0A0A0A] bg-white font-medium" : "border-[#ECECE7] text-[#4A4A48] bg-white hover:text-[#0A0A0A]"}`}>
          <Filter size={12} />{dateFilter || "Date"}
          <ChevronDown size={12} className={openFilter === "date" ? "rotate-180 transition-transform" : "transition-transform"} />
        </button>
        <button onClick={() => setStarredOnly((p) => !p)}
          className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[13px] transition-colors cursor-pointer ${starredOnly ? "border-amber-400 text-amber-800 bg-amber-50 font-medium" : "border-[#ECECE7] text-[#4A4A48] bg-white hover:text-[#0A0A0A]"}`}>
          <Star size={12} className={starredOnly ? "fill-amber-400 text-amber-400" : "text-[#4A4A48]"} />Starred
        </button>
        {hasFilters && (
          <button onClick={() => { setTitleSearch(""); setLocationSearch(""); setDateFilter(""); setStarredOnly(false); }}
            className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl text-[13px] text-red-600 bg-white border border-red-200 hover:bg-red-50 cursor-pointer">
            <X size={12} /> Clear
          </button>
        )}
        <span className="shrink-0 text-xs font-medium text-[#4A4A48] ml-auto">{filtered.length} result{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {openFilter === "date" && (
        <div className="z-50 bg-white rounded-xl shadow-xl border border-[#ECECE7] p-1.5 w-44" style={dropdownStyle}>
          {["Today", "Last 7 days", "Last 30 days"].map((d) => (
            <label key={d} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#FCFCFA] cursor-pointer text-[13px] text-[#0A0A0A]">
              <input type="radio" name="date" checked={dateFilter === d} onChange={() => { setDateFilter(d); setOpenFilter(null); }} className="w-3.5 h-3.5 accent-[#3B82F6]" />{d}
            </label>
          ))}
          {dateFilter && <button onClick={() => { setDateFilter(""); setOpenFilter(null); }} className="w-full mt-1 py-1.5 text-xs text-[#4A4A48] hover:text-[#0A0A0A] rounded-lg">Clear date</button>}
        </div>
      )}
      {(openFilter || statusDropdown) && <div className="fixed inset-0 z-40" onClick={() => { setOpenFilter(null); setStatusDropdown(null); }} />}

      {list.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#ECECE7] flex flex-col items-center justify-center py-20 px-6 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] flex items-center justify-center mb-4">
            {track === "skilled" ? <HardHat size={22} className="text-[#0A0A0A]" /> : <Briefcase size={22} className="text-[#0A0A0A]" />}
          </div>
          <h3 className="text-lg font-semibold text-[#0A0A0A] mb-1">{track === "skilled" ? "Post your first skilled-worker job" : "Post your first job"}</h3>
          <p className="text-[13.5px] text-[#4A4A48] max-w-xs mb-6">
            {track === "skilled" ? "Find drivers, cooks, labour, delivery partners and more." : "Reach qualified candidates and manage applications in one workspace."}
          </p>
          <Link href={postHref} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#0A0A0A] text-white text-[13px] font-semibold transition-colors no-underline"><Plus size={15} /> Post a Job</Link>
        </div>
      ) : viewMode === "board" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {BOARD_COLUMNS.map((col) => {
            const colJobs = filtered.filter((j) => j.status === col);
            const cfg = STATUS_CONFIG[col];
            return (
              <div key={col} className="bg-white rounded-2xl border border-[#ECECE7] p-3 flex flex-col max-h-[calc(100vh-300px)]">
                <div className="flex items-center justify-between px-1 pb-3 mb-2 border-b border-[#ECECE7]">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${cfg.pill}`}><span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />{col}</span>
                  <span className="text-xs font-semibold text-[#4A4A48]">{colJobs.length}</span>
                </div>
                <div className="space-y-2.5 overflow-y-auto flex-1">
                  {colJobs.length === 0 ? <p className="text-xs text-[#4A4A48] text-center py-8">No {col.toLowerCase()} jobs</p> : colJobs.map((job) => (
                    <div key={job.id} onClick={() => { setSelectedJob(job); setSheetJob(job); }}
                      className="rounded-xl bg-[#FCFCFA] hover:bg-white border border-[#ECECE7] hover:border-[#3B82F6] p-3.5 cursor-pointer transition-colors">
                      <h4 className="text-[13.5px] font-semibold text-[#0A0A0A] line-clamp-1">{job.title || "Untitled"}</h4>
                      <p className="text-xs text-[#4A4A48] mt-1 flex items-center gap-1"><MapPin size={11} /> {job.location || "—"}</p>
                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#ECECE7] text-[11.5px]">
                        <span className="font-semibold text-[#0A0A0A]">{appCount(job)} {appCount(job) === 1 ? "applicant" : "applicants"}</span>
                        <span className="text-[#4A4A48]">{formatDateWithYear(job.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex gap-4 lg:h-[calc(100vh-310px)] lg:min-h-115">
          <div className="w-full lg:w-88 shrink-0 flex flex-col bg-white rounded-2xl border border-[#ECECE7] overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
            <div className="px-4 py-3 border-b border-[#ECECE7] bg-[#FCFCFA] flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#4A4A48] uppercase tracking-wider">Job Listings</span>
              <span className="text-[11px] text-[#0A0A0A] font-semibold">{filtered.length} shown</span>
            </div>
            {filtered.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center px-6 py-16">
                <div><p className="text-[13.5px] font-semibold text-[#0A0A0A] mb-1">No jobs found</p><p className="text-xs text-[#4A4A48]">Try adjusting your filters</p></div>
              </div>
            ) : (
              <div className="lg:flex-1 lg:overflow-y-auto divide-y divide-[#ECECE7]">
                {filtered.map((job) => {
                  const cfg = STATUS_CONFIG[job.status] || STATUS_CONFIG.Draft;
                  const sel = selectedJob?.id === job.id, n = appCount(job);
                  return (
                    <div key={job.id} onClick={() => { setSelectedJob(job); setSheetJob(job); }}
                      className={`px-4 py-3.5 cursor-pointer transition-colors border-l-3 ${sel ? "bg-[#FCFCFA] border-l-[#3B82F6]" : "border-l-transparent hover:bg-[#FCFCFA]"}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-xl border border-[#ECECE7] flex items-center justify-center shrink-0 ${sel ? "bg-[#0A0A0A] text-white" : "bg-[#FCFCFA] text-[#0A0A0A]"}`}>
                            {track === "skilled" ? <HardHat size={15} /> : <Briefcase size={15} />}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[13.5px] font-semibold truncate text-[#0A0A0A]">{job.title || <span className="italic font-normal text-[#4A4A48]">Untitled</span>}</h3>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {job.location && <span className="text-[11.5px] text-[#4A4A48] flex items-center gap-0.5 truncate"><MapPin size={10} /> {job.location}</span>}
                              <PostingTypeBadge job={job} />
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {job.starred && <Star size={11} className="fill-amber-400 text-amber-400" />}
                          <span className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${cfg.pill}`}><span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />{job.status}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[11.5px] text-[#4A4A48] ml-12 mt-1.5">
                        {job.type && <span>{job.type}</span>}
                        <span className="text-[#0A0A0A] font-medium">· {n} {n === 1 ? "applicant" : "applicants"}</span>
                        {job.createdAt && <span>· {formatDateWithYear(job.createdAt)}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="hidden lg:flex flex-1 flex-col bg-white rounded-2xl border border-[#ECECE7] overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
            {!selectedJob ? (
              <div className="flex-1 flex items-center justify-center text-center px-6">
                <div>
                  <div className="w-11 h-11 bg-[#FCFCFA] border border-[#ECECE7] rounded-xl flex items-center justify-center mx-auto mb-3"><Eye size={18} className="text-[#0A0A0A]" /></div>
                  <p className="text-[13.5px] font-semibold text-[#0A0A0A]">Select a job to view details</p>
                </div>
              </div>
            ) : (
              <>
                <div className="px-6 py-4 border-b border-[#ECECE7] bg-[#FCFCFA] flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center shrink-0">{track === "skilled" ? <HardHat size={19} /> : <Briefcase size={19} />}</div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-[#0A0A0A] leading-tight">{selectedJob.title || <span className="italic font-normal text-[#4A4A48]">Untitled Draft</span>}</h2>
                        <PostingTypeBadge job={selectedJob} />
                      </div>
                      <p className="text-[12.5px] text-[#4A4A48] mt-0.5">{[selectedJob.type || selectedJob.jobType, selectedJob.location || "—"].filter(Boolean).join(" · ")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusControl job={selectedJob} />
                    {!selectedJob.legacy && (
                      <Link href={`/employer/dashboard/create-job?draftId=${selectedJob.id}`} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0A0A0A] hover:bg-[#3B82F6] text-white transition-colors no-underline">
                        {selectedJob.status === "Draft" ? <><FileEdit size={13} /> Continue</> : <><Pencil size={13} /> Edit</>}
                      </Link>
                    )}
                    <button onClick={() => setDeleteConfirm(selectedJob.id)} title="Delete job" className="w-8 h-8 flex items-center justify-center rounded-xl text-[#4A4A48] hover:bg-red-50 hover:text-red-600 hover:border-red-200 border border-[#ECECE7] bg-white cursor-pointer transition-colors"><Trash2 size={13} /></button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6">{renderDetailBody(selectedJob)}</div>
              </>
            )}
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs px-4">
          <div className="bg-white rounded-2xl border border-[#ECECE7] shadow-2xl p-6 max-w-sm w-full">
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center mb-3"><Trash2 size={17} className="text-red-600" /></div>
            <h3 className="text-base font-semibold text-[#0A0A0A] mb-1">Delete this job?</h3>
            <p className="text-[13px] text-[#4A4A48] mb-5">This action is permanent and removes all applicant data for this listing.</p>
            <div className="flex gap-2.5">
              <button onClick={handleDeleteConfirmed} disabled={deleting} className="flex-1 py-2 text-[13px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer disabled:opacity-60">{deleting ? "Deleting…" : "Delete"}</button>
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2 text-[13px] font-semibold text-[#0A0A0A] bg-[#FCFCFA] border border-[#ECECE7] rounded-xl cursor-pointer">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {sheetJob && (
        <div className={`${viewMode === "list" ? "lg:hidden" : ""} fixed inset-0 z-50`}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheetJob(null)} />
          <div className="absolute bottom-0 left-0 right-0 lg:inset-y-6 lg:left-auto lg:right-6 lg:w-full lg:max-w-2xl bg-white rounded-t-2xl lg:rounded-2xl border border-[#ECECE7] shadow-2xl max-h-[88vh] lg:max-h-none flex flex-col overflow-hidden">
            <div className="px-5 py-4 flex items-start justify-between border-b border-[#ECECE7] bg-[#FCFCFA]">
              <div>
                <h3 className="text-base font-semibold text-[#0A0A0A]">{sheetJob.title || "Untitled"}</h3>
                <p className="text-xs text-[#4A4A48] mt-0.5">{sheetJob.location || "—"}</p>
              </div>
              <button onClick={() => setSheetJob(null)} className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#ECECE7] bg-white text-[#0A0A0A] cursor-pointer"><X size={16} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {renderDetailBody(sheetJob)}
              <div className="flex gap-2 pt-4">
                {!sheetJob.legacy && (
                  <Link href={`/employer/dashboard/create-job?draftId=${sheetJob.id}`} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold text-white bg-[#0A0A0A] hover:bg-[#3B82F6] transition-colors no-underline">
                    <Pencil size={14} /> {sheetJob.status === "Draft" ? "Continue Editing" : "Edit Job"}
                  </Link>
                )}
                <button onClick={() => { setDeleteConfirm(sheetJob.id); setSheetJob(null); }} className="w-11 h-11 flex items-center justify-center rounded-xl text-red-600 border border-[#ECECE7] bg-white hover:bg-red-50 cursor-pointer"><Trash2 size={15} /></button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}