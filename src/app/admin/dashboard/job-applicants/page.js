"use client";
import { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Eye, Phone, Mail, MapPin, Users, FileText, ChevronDown, Check } from "lucide-react";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import AdminSidebar, {
    getStoredSidebarCollapsed,
    TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";

const TABS = ["All", "Applied", "Shortlisted", "Interview", "Hired", "Rejected"];

const PILL = {
    Applied: "bg-black/5 text-black/70 border-black/10",
    Shortlisted: "bg-blue-50 text-blue-700 border-blue-200",
    Interview: "bg-amber-50 text-amber-700 border-amber-200",
    Interviewing: "bg-amber-50 text-amber-700 border-amber-200",
    Hired: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Rejected: "bg-rose-50 text-rose-600 border-rose-200",
};

const JOB_STATUS_PILL = {
    open: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    active: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    paused: "bg-amber-50 text-amber-700 border-amber-200/80",
    closed: "bg-rose-50 text-rose-600 border-rose-200/80",
    draft: "bg-black/5 text-black/65 border-black/10",
};

const fmt = (v) => {
    if (!v) return "—";
    const d = new Date(v);
    return isNaN(d.getTime())
        ? "—"
        : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// Searchable job dropdown: type to filter, scroll, arrow keys + Enter.
function JobPicker({ jobs, value, onChange }) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState("");
    const [hi, setHi] = useState(0);
    const wrapRef = useRef(null);
    const listRef = useRef(null);

    const selected = jobs.find((j) => j.id === value);

    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        return s ? jobs.filter((j) => (j.title || "").toLowerCase().includes(s)) : jobs;
    }, [jobs, q]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [open]);

    useEffect(() => {
        setHi(0);
    }, [q, open]);

    useEffect(() => {
        listRef.current?.children[hi]?.scrollIntoView({ block: "nearest" });
    }, [hi]);

    const pick = (j) => {
        setOpen(false);
        setQ("");
        if (j.id !== value) onChange(j.id);
    };

    const onKey = (e) => {
        if (e.key === "Escape") setOpen(false);
        else if (e.key === "ArrowDown") {
            e.preventDefault();
            setHi((h) => Math.min(list.length - 1, h + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => Math.max(0, h - 1));
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (list[hi]) pick(list[hi]);
        }
    };

    return (
        <div ref={wrapRef} className="relative w-full lg:w-[440px]">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="w-full flex items-center justify-between gap-3 bg-[#FCFCFA] border border-black/12 rounded-xl px-3.5 py-2.5 text-left hover:border-black/30 focus:outline-none focus:border-[#3B82F6] cursor-pointer"
            >
                <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">
                        {selected ? selected.title : "No staff-posted jobs"}
                    </span>
                    {selected && (
                        <span className="block text-[11px] font-semibold text-black/45">
                            {selected.applicants} applied · {selected.status}
                        </span>
                    )}
                </span>
                <ChevronDown
                    size={15}
                    className={`shrink-0 text-black/50 transition-transform ${open ? "rotate-180" : ""}`}
                />
            </button>

            {open && (
                <div className="absolute z-30 left-0 right-0 mt-2 bg-white rounded-2xl border border-black/12 shadow-xl overflow-hidden">
                    <div className="p-2.5 border-b border-black/10">
                        <input
                            autoFocus
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={onKey}
                            placeholder="Type to filter..."
                            className="w-full bg-[#FCFCFA] border border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm font-semibold placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/20"
                        />
                    </div>
                    <ul ref={listRef} className="max-h-72 overflow-y-auto">
                        {list.length === 0 ? (
                            <li className="px-4 py-6 text-center text-xs font-bold text-black/45">
                                No jobs match &ldquo;{q}&rdquo;
                            </li>
                        ) : (
                            list.map((j, i) => (
                                <li key={j.id}>
                                    <button
                                        type="button"
                                        onMouseEnter={() => setHi(i)}
                                        onClick={() => pick(j)}
                                        className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer ${i === hi ? "bg-[#FCFCFA]" : ""
                                            }`}
                                    >
                                        <span className={`text-sm truncate ${j.id === value ? "font-extrabold" : "font-semibold"}`}>
                                            {j.title}
                                        </span>
                                        <span className="flex items-center gap-2 shrink-0 text-[11px] font-bold text-black/45 whitespace-nowrap">
                                            {j.applicants} applied
                                            <span
                                                className={`px-2 py-0.5 rounded-full border ${JOB_STATUS_PILL[String(j.status || "").toLowerCase()] || JOB_STATUS_PILL.draft
                                                    }`}
                                            >
                                                {j.status || "—"}
                                            </span>
                                            {j.id === value && <Check size={14} className="text-[#3B82F6]" />}
                                        </span>
                                    </button>
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}

function MaskedText({ text }) {
    const [pos, setPos] = useState(null);
    if (!text) return null;
    const half = Math.max(3, Math.ceil(text.length / 2));
    const short = text.length > half ? `${text.slice(0, half)}...` : text;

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
                    {text}
                </span>
            )}
        </span>
    );
}

function Inner() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [collapsed, setCollapsed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [jobs, setJobs] = useState([]);
    const [activeJobId, setActiveJobId] = useState("");
    const [apps, setApps] = useState([]);
    const [tab, setTab] = useState("All");
    const [search, setSearch] = useState("");
    const [busyId, setBusyId] = useState("");
    const [modal, setModal] = useState(null); // { app, status }
    const [note, setNote] = useState("");

    useEffect(() => {
        setCollapsed(getStoredSidebarCollapsed());
        const h = () => setCollapsed(getStoredSidebarCollapsed());
        window.addEventListener(TOGGLE_EVENT, h);
        return () => window.removeEventListener(TOGGLE_EVENT, h);
    }, []);

    const load = async (jobId) => {
        setLoading(true);
        setError("");
        try {
            const qs = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
            const data = await api(`/api/admin/applications${qs}`);
            setJobs(data.jobs || []);
            setActiveJobId(data.activeJobId || "");
            setApps(data.applications || []);
        } catch (err) {
            if (err.message === "Not allowed") router.replace("/admin");
            else setError(err.message || "Could not load applicants.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const unsub = auth.onAuthStateChanged((user) => {
            if (!user) return router.replace("/admin");
            load(searchParams.get("jobId") || "");
        });
        return () => unsub();
    }, []);

    const selectJob = (id) => {
        setTab("All");
        router.replace(`/admin/dashboard/job-applicants?jobId=${id}`);
        load(id);
    };

    const counts = useMemo(() => {
        const c = { All: apps.length };
        TABS.slice(1).forEach((t) => (c[t] = apps.filter((a) => a.status === t).length));
        return c;
    }, [apps]);

    const rows = useMemo(() => {
        let list = tab === "All" ? apps : apps.filter((a) => a.status === tab);
        const q = search.trim().toLowerCase();
        if (q) {
            list = list.filter((a) =>
                [a.name, a.email, a.phone, a.location, a.headline, ...(a.skills || [])]
                    .filter(Boolean)
                    .some((v) => String(v).toLowerCase().includes(q)),
            );
        }
        return list;
    }, [apps, tab, search]);

    const activeJob = jobs.find((j) => j.id === activeJobId);

    const changeStatus = async (app, status, noteText = "") => {
        setBusyId(app.id);
        try {
            const r = await api("/api/admin/applications/status", {
                method: "POST",
                body: JSON.stringify({ applicationId: app.id, status, note: noteText }),
            });
            setApps((prev) =>
                prev.map((a) => (a.id === app.id ? { ...a, status, notes: r.notes ?? a.notes } : a)),
            );
        } catch (err) {
            alert(err.message || "Could not update status.");
        } finally {
            setBusyId("");
        }
    };

    const openResume = async (url) => {
        try {
            const r = await api(`/api/resume-link?url=${encodeURIComponent(url)}`);
            window.open(r.url, "_blank", "noopener,noreferrer");
        } catch {
            alert("Could not open the resume.");
        }
    };

    const confirmModal = async (e) => {
        e.preventDefault();
        const { app, status } = modal;
        setModal(null);
        await changeStatus(app, status, note);
        setNote("");
    };

    const openModal = (app, status) => {
        setNote("");
        setModal({ app, status });
    };

    return (
        <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
            <AdminSidebar />
            <main className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"}`}>
                <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Job Applicants</h1>
                            <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                                See who applied to staff-posted jobs, open resumes, and move people through the pipeline.
                            </p>
                        </div>
                        <button
                            onClick={() => router.push("/admin/dashboard/adminjobs")}
                            className="self-start px-4 py-2.5 rounded-xl bg-white border border-black/12 text-xs font-extrabold hover:border-black transition cursor-pointer"
                        >
                            ← Admin Jobs
                        </button>
                    </div>

                    <div className="bg-white rounded-2xl border border-black/12 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <JobPicker jobs={jobs} value={activeJobId} onChange={selectJob} />

                        <div className="relative w-full lg:w-72">
                            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40" />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, skill, city..."
                                className="w-full bg-[#FCFCFA] border border-black/12 rounded-xl pl-9 pr-3.5 py-2.5 text-xs font-semibold placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6]"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {TABS.map((t) => (
                            <button
                                key={t}
                                onClick={() => setTab(t)}
                                className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition cursor-pointer ${tab === t ? "bg-[#000000] text-[#FCFCFA]" : "bg-white border border-black/12 text-black/60 hover:text-black"
                                    }`}
                            >
                                {t} <span className="opacity-60 tabular-nums">{counts[t] ?? 0}</span>
                            </button>
                        ))}
                    </div>

                    <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
                        {loading ? (
                            <div className="p-12 text-center text-xs font-bold text-black/45">Loading applicants…</div>
                        ) : error ? (
                            <div className="p-12 text-center text-xs font-bold text-rose-600">{error}</div>
                        ) : rows.length === 0 ? (
                            <div className="p-12 text-center">
                                <Users size={30} className="mx-auto text-black/25 mb-2" />
                                <p className="text-sm font-extrabold">No applicants here yet</p>
                                <p className="text-xs font-medium text-black/45 mt-1">
                                    {activeJob ? `Nobody in "${tab}" for ${activeJob.title}.` : "Pick a job above."}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-left border-b border-black/10 bg-[#FCFCFA] text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                                            <th className="px-4 py-3.5">Applicant</th>
                                            <th className="px-4 py-3.5">Contact</th>
                                            <th className="px-4 py-3.5">Applied</th>
                                            <th className="px-4 py-3.5">Status</th>
                                            <th className="px-4 py-3.5">Resume</th>
                                            <th className="px-4 py-3.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black/8">
                                        {rows.map((a) => (
                                            <tr key={a.id} className="hover:bg-[#FCFCFA] transition-colors align-top">
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        {a.photoUrl ? (
                                                            <img src={a.photoUrl} alt="" className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0" />
                                                        ) : (
                                                            <div className="w-9 h-9 rounded-full bg-black text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                                                                {(a.name || "?")[0].toUpperCase()}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="font-extrabold text-[13.5px] truncate">{a.name}</p>
                                                            {a.headline && <p className="text-[11px] font-medium text-black/50 truncate max-w-[200px]">{a.headline}</p>}
                                                            {a.location && (
                                                                <p className="text-[11px] font-medium text-black/50 flex items-center gap-1 mt-0.5">
                                                                    <MapPin size={10} /> {a.location}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-xs font-semibold text-black/70 space-y-1">
                                                    {a.email && <p className="flex items-center gap-1.5"><Mail size={11} /> <MaskedText text={a.email} /></p>}
                                                    {a.phone && <p className="flex items-center gap-1.5"><Phone size={11} /> <MaskedText text={a.phone} /></p>}
                                                </td>
                                                <td className="px-4 py-3.5 text-xs font-semibold text-black/55 tabular-nums whitespace-nowrap">
                                                    {fmt(a.appliedAt)}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className={`inline-flex text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${PILL[a.status] || PILL.Applied}`}>
                                                        {a.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    {a.resumeUrl ? (
                                                        <button
                                                            onClick={() => openResume(a.resumeUrl)}
                                                            className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-black/12 hover:border-black transition cursor-pointer"
                                                        >
                                                            <FileText size={12} /> View
                                                        </button>
                                                    ) : (
                                                        <span className="text-xs text-black/35">—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                        {a.slug && (
                                                            <a
                                                                href={`/dashboard/${a.slug}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-xl bg-white border border-black/12 hover:border-black"
                                                            >
                                                                <Eye size={12} /> Profile
                                                            </a>
                                                        )}
                                                        <button
                                                            disabled={busyId === a.id || a.status === "Shortlisted"}
                                                            onClick={() => changeStatus(a, "Shortlisted")}
                                                            className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-[#3B82F6] text-white hover:bg-blue-600 disabled:opacity-40 cursor-pointer"
                                                        >
                                                            {a.status === "Shortlisted" ? "Shortlisted ✓" : "Shortlist"}
                                                        </button>
                                                        <button
                                                            disabled={busyId === a.id || a.status === "Interview"}
                                                            onClick={() => openModal(a, "Interview")}
                                                            className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-700 hover:bg-amber-50 disabled:opacity-40 cursor-pointer"
                                                        >
                                                            Interview
                                                        </button>
                                                        <button
                                                            disabled={busyId === a.id || a.status === "Hired"}
                                                            onClick={() => openModal(a, "Hired")}
                                                            className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                                                        >
                                                            Hire
                                                        </button>
                                                        <button
                                                            disabled={busyId === a.id || a.status === "Rejected"}
                                                            onClick={() => openModal(a, "Rejected")}
                                                            className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                                                        >
                                                            Reject
                                                        </button>
                                                    </div>
                                                    {a.notes?.length > 0 && (
                                                        <p className="text-[11px] font-medium text-black/45 mt-2 text-right truncate max-w-[320px] ml-auto">
                                                            Last note: {a.notes[a.notes.length - 1].text}
                                                        </p>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {modal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30" onClick={() => setModal(null)}>
                    <form
                        onSubmit={confirmModal}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-2xl border border-black/12 w-full max-w-md p-5 shadow-xl space-y-4"
                    >
                        <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#3B82F6]">
                                Move to {modal.status}
                            </p>
                            <h3 className="text-lg font-extrabold mt-0.5">{modal.app.name}</h3>
                        </div>
                        <div>
                            <label className="block text-[11px] font-extrabold text-black/70 mb-1">
                                Note (optional, saved in the candidate file)
                            </label>
                            <textarea
                                rows={3}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder={
                                    modal.status === "Interview"
                                        ? "Date, time, interviewer or meeting link..."
                                        : modal.status === "Hired"
                                            ? "Package agreed, start date..."
                                            : "Reason or feedback..."
                                }
                                className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-black/12 bg-[#FCFCFA] focus:bg-white focus:outline-none focus:border-[#3B82F6]"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setModal(null)} className="text-xs font-bold px-3.5 py-2 rounded-xl border border-black/12 hover:bg-black/5 cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit" className="text-xs font-extrabold px-4 py-2 rounded-xl bg-[#000000] text-white hover:bg-black/85 cursor-pointer">
                                Confirm
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default function AdminJobApplicantsPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#FCFCFA]" />}>
            <Inner />
        </Suspense>
    );
}