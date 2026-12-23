"use client";
import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "firebase/auth";
import {
  IoNotificationsOutline, IoChatbubbleOutline, IoPersonCircleOutline, IoLogOutOutline, IoSearchOutline,
  IoLocationOutline, IoMailOutline, IoChevronDown, IoCloseCircle, IoCashOutline, IoFunnelOutline,
  IoMenuOutline, IoCloseOutline, IoCheckmark, IoBriefcaseOutline,
} from "react-icons/io5";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import mainlogo from "@/images/mainlogo.png";
import HelpPanel from "@/employerComponets/HelpPanel";
import useNewRecommendedJobs from "@/dashboardComponents/useNewRecommendedJobs";

const FONT = { fontFamily: "Arial, Helvetica, sans-serif" };
const SHADOW = { boxShadow: "0 8px 24px rgba(0,0,0,0.08)", ...FONT };
const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  {
    href: "/dashboard/jobs",
    label: "Jobs",
    dropdown: [
      { href: "/dashboard/jobs", label: "All Jobs" },
      { href: "/dashboard/jobs/recommended", label: "Recommended Jobs" },
      { href: "/dashboard/saved-jobs?tab=Applied", label: "Applied Jobs" },
      { href: "/dashboard/saved-jobs?tab=Saved", label: "Saved Jobs" },
    ],
  },
];
const MENU_LINKS = [["My Profile", "/dashboard/profile"], ["Jobs Abroad", "/"], ["Blogs", "/blogs"], ["FAQs", "/faqs"]];
const DEFAULT_TAGS = ["Software Developer", "Full Stack Developer", "Frontend Developer", "Web Developer", "React Developer", "Backend Developer"];
const ROLE_KEYWORDS = [
  "Full Stack Developer", "Software Engineer", "Software Developer", "Frontend Developer", "Backend Developer", "Web Developer",
  "React Developer", "Next.js", "Node.js", "Python Developer", "Java Developer", "UI/UX Designer", "Data Analyst",
];
const CURRENCIES = [
  ["INR", "Indian Rupee"], ["USD", "US Dollar"], ["CAD", "Canadian Dollar"], ["EUR", "Euro"], ["GBP", "British Pound"],
  ["AED", "UAE Dirham"], ["AUD", "Australian Dollar"], ["SGD", "Singapore Dollar"], ["SAR", "Saudi Riyal"],
  ["QAR", "Qatari Riyal"], ["JPY", "Japanese Yen"], ["KRW", "South Korean Won"],
];
const RANGES = {
  INR: ["INR 3 - 6 LPA", "INR 6 - 12 LPA", "INR 12 - 24 LPA", "INR 24+ LPA"],
  JPY: ["JPY 300k - 500k / mo", "JPY 500k - 800k / mo", "JPY 800k - 1.2M / mo", "JPY 1.2M+ / mo"],
  KRW: ["KRW 3M - 5M / mo", "KRW 5M - 8M / mo", "KRW 8M - 12M / mo", "KRW 12M+ / mo"],
};
const rangesFor = (c) => RANGES[c] || ["2k - 5k", "5k - 10k", "10k - 18k", "18k+"].map((r) => `${c} ${r} / mo`);
const SORTS = ["Latest", "Highest Salary", "Most Relevant"];
const PLACE_TYPES = new Set(["country", "state", "city", "town", "district", "county"]);
const ALIASES = [{ names: ["gurgaon", "gurugram"], state: "haryana", label: "Gurugram, Haryana, India", prefixes: ["gurug", "gurga"] }];

const BOX = "px-3 rounded-[10px] border border-[#E5E5DF] focus-within:border-[#3B82F6] bg-white flex items-center gap-2 transition-colors";
const SQUARE = "w-9 h-9 rounded-[10px] border transition-colors flex items-center justify-center";
const squareState = (on) => (on ? "bg-[#FCFCFA] border-[#3B82F6] text-[#3B82F6]" : "bg-white border-[#E5E5DF] text-[#333332] hover:bg-[#FCFCFA] hover:text-black");
const ROW = "block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors";
const INPUT = "w-full bg-transparent outline-none text-black placeholder:text-[#4A4A48]";

const badgeText = (n) => (n > 9 ? "9+" : n);
const Badge = ({ n, cls }) => n > 0 && <span className={`rounded-full bg-[#3B82F6] text-white font-medium flex items-center justify-center ${cls}`}>{badgeText(n)}</span>;
const Panel = ({ className, children }) => (
  <div className={`absolute top-full mt-1.5 bg-white rounded-xl border border-[#E5E5DF] z-50 ${className}`} style={SHADOW}>{children}</div>
);
const Opt = ({ selected, onClick, pad, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center justify-between rounded-lg text-[13px] text-left border-none cursor-pointer transition-colors ${pad} ${selected ? "bg-[#FCFCFA] font-medium text-[#3B82F6]" : "bg-transparent text-black hover:bg-[#FCFCFA]"}`}
  >
    <span>{children}</span>
    {selected && <IoCheckmark size={14} className="text-[#3B82F6] shrink-0" />}
  </button>
);
const Clear = ({ onClick, label, size }) => (
  <button type="button" onClick={onClick} aria-label={label} className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center">
    <IoCloseCircle size={size} />
  </button>
);

function buildTags(u) {
  const text = `${u.bio || ""} ${u.description || ""}`.toLowerCase();
  const all = [
    ...(Array.isArray(u.lookingForRoles) ? u.lookingForRoles : []),
    u.freelanceRole,
    ...ROLE_KEYWORDS.filter((k) => text.includes(k.toLowerCase())),
    ...(Array.isArray(u.skills) ? u.skills : []),
  ];
  const seen = new Set();
  const tags = [];
  all.forEach((raw) => {
    const t = typeof raw === "string" ? raw.trim() : "";
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      tags.push(t);
    }
  });
  return tags.length ? tags.slice(0, 8) : DEFAULT_TAGS;
}

function timeAgo(ts) {
  if (!ts) return "";
  const s = Math.floor((Date.now() - (ts?.toDate ? ts.toDate() : new Date(ts)).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function formatEmployerTitle(n) {
  const company = (n.company || n.companyName || "").trim();
  const rawName = (n.senderFirstName || n.firstName || n.senderName || "").trim();
  const firstName = rawName && rawName.toLowerCase() !== "employer" ? rawName.split(/\s+/)[0] : "";
  if (company && firstName) return `${company} (${firstName})`;
  if (company) return company;
  if (firstName) return firstName;
  return "Employer";
}

function groupNotifs(raw) {
  if (!Array.isArray(raw)) return [];
  const map = new Map();
  raw.forEach((n, i) => {
    const key = n.convId || n.conversationId || n.chat_id || `${n.company || ""}-${n.senderName || i}`;
    const existing = map.get(key);
    const count = n.read === true ? 0 : Math.max(0, Number(n.unread) || 0);
    if (!existing) {
      map.set(key, {
        ...n,
        key,
        convId: n.convId || n.conversationId || n.chat_id || "",
        unread: count,
      });
    } else {
      const nTime = new Date(n.lastMessageAt || n.createdAt || 0).getTime();
      const eTime = new Date(existing.lastMessageAt || existing.createdAt || 0).getTime();
      map.set(key, {
        ...(nTime >= eTime ? n : existing),
        key,
        convId: existing.convId || n.convId || "",
        unread: existing.unread + count,
      });
    }
  });
  return [...map.values()].sort(
    (a, b) => new Date(b.lastMessageAt || b.createdAt || 0).getTime() - new Date(a.lastMessageAt || a.createdAt || 0).getTime()
  );
}

function AlertsDrawer({ open, notifications, onClose, onNotifClick }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const totalCount = notifications.reduce((s, n) => s + (n.unread || 0), 0);
  const has = notifications.length > 0;

  return (
    <div className="fixed inset-0 z-60 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <aside className="relative z-10 w-80 sm:w-96 max-w-[88vw] h-full bg-white border-l border-[#E5E5DF] flex flex-col justify-between overflow-hidden shadow-2xl text-black" style={FONT}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E5DF] shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold text-black">Alerts</span>
            {totalCount > 0 && <span className="px-2 py-0.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] text-[11px] font-semibold">{totalCount} unread</span>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close alerts" className="w-8 h-8 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center justify-center text-[#333332] hover:text-black cursor-pointer transition-colors">
            <IoCloseOutline size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {has ? (
            <div className="divide-y divide-[#FCFCFA]">
              {notifications.map((n, idx) => {
                const isUnread = (n.unread || 0) > 0;
                return (
                  <button
                    key={n.key || n.convId || idx}
                    type="button"
                    onClick={() => {
                      onNotifClick(n);
                      onClose();
                    }}
                    className={`w-full flex items-start gap-3 px-4 py-3.5 border-none cursor-pointer text-left transition-colors font-normal ${isUnread ? "bg-[#3B82F6]/5 hover:bg-[#3B82F6]/10" : "bg-transparent hover:bg-[#FCFCFA]"
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isUnread ? "bg-[#3B82F6]/15" : "bg-[#F3F4F6]"}`}>
                      <IoMailOutline size={15} className={isUnread ? "text-[#3B82F6]" : "text-[#6B7280]"} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[13px] truncate ${isUnread ? "font-semibold text-black" : "font-normal text-[#4A4A48]"}`}>
                        {formatEmployerTitle(n)}
                      </p>
                      <p className="text-[12px] font-normal text-[#4A4A48] line-clamp-2 mt-0.5">
                        Sent you a message
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-[11px] font-normal text-[#5A5A58]">
                          {timeAgo(n.lastMessageAt || n.createdAt)}
                        </p>
                        <span className={`text-[10.5px] font-medium ${isUnread ? "text-[#3B82F6]" : "text-[#9CA3AF]"}`}>
                          • {isUnread ? "Unread" : "Read"}
                        </span>
                      </div>
                    </div>
                    {isUnread && (
                      <Badge n={n.unread} cls="shrink-0 min-w-[18px] h-[18px] px-1 text-[10px] mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center py-16 px-6 text-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FCFCFA] border border-[#E5E5DF] flex items-center justify-center">
                <IoNotificationsOutline size={22} className="text-[#4A4A48]" />
              </div>
              <p className="text-[13.5px] font-medium text-black">No new alerts</p>
              <p className="text-[12px] text-[#4A4A48]">Unread employer messages and updates will appear here.</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#E5E5DF] bg-white shrink-0">
          <Link href="/dashboard/messages" onClick={onClose} className="flex items-center justify-center w-full py-2.5 rounded-[10px] bg-[#3B82F6] hover:bg-black text-[13px] font-normal text-white transition-colors">
            View all messages →
          </Link>
        </div>
      </aside>
    </div>
  );
}

function DashNavbarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [ui, setUi] = useState({});
  const [tags, setTags] = useState(DEFAULT_TAGS);
  const [notifs, setNotifs] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [location, setLocation] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [salary, setSalary] = useState("");
  const [customMin, setCustomMin] = useState("");
  const [customMax, setCustomMax] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [locFocused, setLocFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSug, setLoadingSug] = useState(false);

  const newRecCount = useNewRecommendedJobs(pathname);
  const refs = { loc: useRef(null), profile: useRef(null), salary: useRef(null), sort: useRef(null), jobs: useRef(null) };

  const set = (patch) => setUi((s) => ({ ...s, ...patch }));
  const toggleMenu = (key) => set({ currency: false, salary: false, sort: false, [key]: !ui[key] });
  const totalUnread = notifs.reduce((s, n) => s + (n.unread || 0), 0);
  const inJobs = pathname.startsWith("/dashboard/jobs") || pathname === "/dashboard/saved-jobs" || pathname.startsWith("/dashboard/saved-jobs/");
  const ranges = useMemo(() => rangesFor(currency), [currency]);
  const unit = currency === "INR" ? "LPA" : "/ mo";
  const hasFilters = Boolean(keyword.trim() || location.trim() || salary.trim() || sortBy.trim());

  useEffect(() => set({ jobs: false, mobile: false, mobileSearch: false, alerts: false }), [pathname, searchParams]);

  useEffect(() => {
    let active = true;
    let pollTimer = null;

    const loadUnread = async () => {
      try {
        const data = await api("/api/notifications/unread");
        if (active && Array.isArray(data?.notifications)) {
          setNotifs(groupNotifs(data.notifications));
        }
      } catch {
        if (active) setNotifs([]);
      }
    };

    const unsub = auth.onAuthStateChanged(async (user) => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (!user) {
        if (active) {
          setNotifs([]);
          setTags(DEFAULT_TAGS);
        }
        return;
      }
      try {
        const me = await api("/api/me");
        const profile = me?.user || me?.profile || me;
        if (active && profile) setTags(buildTags(profile));
      } catch (err) {
        console.error("Failed to fetch user profile tags:", err);
      }
      loadUnread();
      pollTimer = setInterval(loadUnread, 15000);
    });

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
      unsub();
    };
  }, []);

  useEffect(() => {
    const trimmed = location.trim();
    if (!trimmed) return setSuggestions([]);
    const timer = setTimeout(async () => {
      setLoadingSug(true);
      try {
        const lower = trimmed.toLowerCase();
        const presets = [];
        if ("remote".startsWith(lower)) presets.push({ label: "Remote" });
        ALIASES.forEach((a) => a.prefixes.some((p) => lower.startsWith(p)) && presets.push({ label: a.label }));

        const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=10&lang=en`);
        const data = await res.json();
        const found = (data.features || [])
          .map((f) => f.properties || {})
          .filter((p) => {
            const name = (p.name || "").toLowerCase();
            const clash = ALIASES.some((a) => a.names.includes(name) && (p.state || "").toLowerCase() !== a.state);
            return !/\d/.test(p.name || "") && !clash && (PLACE_TYPES.has(p.type) || PLACE_TYPES.has(p.osm_value));
          })
          .map((p) => {
            if (p.type === "country") return { label: p.name || p.country };
            const parts = [p.name || p.city || p.town || p.district, p.state, p.country].filter(Boolean);
            return { label: parts.filter((x, i) => i === 0 || x.toLowerCase() !== parts[i - 1].toLowerCase()).join(", ") };
          });
        const all = [...presets, ...found].filter((s) => s.label);
        setSuggestions([...new Map(all.map((s) => [s.label.toLowerCase(), s])).values()].slice(0, 7));
      } catch {
        setSuggestions([]);
      } finally {
        setLoadingSug(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [location]);

  useEffect(() => {
    if (!locFocused) setSuggestions([]);
  }, [locFocused]);

  useEffect(() => {
    const onDown = (e) => {
      const outside = (r) => r.current && !r.current.contains(e.target);
      if (outside(refs.loc)) setLocFocused(false);
      if (outside(refs.profile)) set({ profileMenu: false });
      if (outside(refs.salary)) set({ salary: false, currency: false });
      if (outside(refs.sort)) set({ sort: false });
      if (outside(refs.jobs)) set({ jobs: false });
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const search = (over = {}, navigate = true) => {
    const v = { keyword, location, salary, currency, sortBy, ...over };
    window.dispatchEvent(new CustomEvent("jobSearch", { detail: { title: v.keyword, location: v.location, salary: v.salary, currency: v.currency, sortBy: v.sortBy || "Latest" } }));
    if (!navigate) return;
    const params = new URLSearchParams();
    if (v.keyword) params.set("q", v.keyword);
    if (v.location) params.set("location", v.location);
    if (v.salary) {
      params.set("salary", v.salary);
      params.set("currency", v.currency);
    }
    if (v.sortBy) params.set("sort", v.sortBy);
    router.push(`/dashboard/jobs?${params}`);
  };

  const onEnter = (e) => {
    if (e.key !== "Enter") return;
    setLocFocused(false);
    set({ mobileSearch: false });
    search();
  };

  const pick = (setter, field, value) => {
    setter(value);
    set({ mobileSearch: false, salary: false, sort: false });
    search({ [field]: value });
  };

  const applyCustom = () => {
    const min = customMin.trim();
    const max = customMax.trim();
    if (!min && !max) return;
    pick(setSalary, "salary", min && max ? `${currency} ${min} - ${max} ${unit}` : min ? `${currency} ${min}+ ${unit}` : `${currency} up to ${max} ${unit}`);
  };

  const handleNotifClick = (n) => {
    setNotifs((prev) =>
      prev.map((item) =>
        item.key === n.key ? { ...item, unread: 0, read: true } : item
      )
    );
    if (n.convId) {
      api("/api/messages", { method: "PATCH", body: JSON.stringify({ conversationId: n.convId, readerSide: "applicant" }) }).catch(() => { });
      router.push(`/dashboard/messages?conv=${n.convId}`);
    } else {
      router.push("/dashboard/messages");
    }
  };

  const isActive = (href) => (href === "/dashboard" ? pathname === href : href === "/dashboard/jobs" ? inJobs : pathname === href || pathname.startsWith(`${href}/`));
  const isSubActive = (href) =>
    href.startsWith("/dashboard/saved-jobs")
      ? pathname === "/dashboard/saved-jobs" && href.includes(`tab=${searchParams.get("tab") || "Saved"}`)
      : pathname === href;

  const searchBox = (h, size, text, withClear) => (
    <>
      <IoSearchOutline size={size} className="text-[#4A4A48] shrink-0" />
      <input type="text" placeholder="Search for role, skill, or keyword" value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={onEnter} className={`${INPUT} ${text}`} />
      {keyword && withClear && <Clear onClick={(e) => { e.stopPropagation(); setKeyword(""); search({ keyword: "" }, false); }} label="Clear search" size={h} />}
    </>
  );

  const subLink = (sub, cls, badge, onClick) => (
    <Link key={sub.href} href={sub.href} onClick={onClick} className={cls}>
      <span>{sub.label}</span>
      {sub.href === "/dashboard/jobs/recommended" && <Badge n={newRecCount} cls={badge} />}
    </Link>
  );

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-white border-b border-[#E5E5DF] text-black" style={FONT}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/dashboard" className="flex items-center shrink-0">
            <Image src={mainlogo} alt="Logo" height={32} className="h-8 w-auto object-contain" priority />
          </Link>

          <div className="flex items-center gap-2.5 lg:gap-5 flex-1 justify-end min-w-0 h-full">
            <nav className="hidden lg:flex items-center gap-6 h-full shrink-0">
              {NAV.map((item) => {
                const active = isActive(item.href);
                const cls = `h-full flex items-center text-[14px] transition-colors whitespace-nowrap ${active ? "font-semibold text-black" : "font-normal text-[#4A4A48] hover:text-black"}`;
                if (!item.dropdown) return <Link key={item.href} href={item.href} className={cls}>{item.label}</Link>;
                return (
                  <div key={item.href} ref={refs.jobs} className="relative h-full flex items-center" onMouseEnter={() => set({ jobs: true })} onMouseLeave={() => set({ jobs: false })}>
                    <button type="button" onClick={() => set({ jobs: !ui.jobs })} className={`${cls} gap-1 bg-transparent border-none cursor-pointer`}>
                      <span>{item.label}</span>
                      <Badge n={newRecCount} cls="ml-1 px-1.5 text-[10px] leading-4" />
                      <IoChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${ui.jobs ? "rotate-180" : ""} ${active ? "text-black" : "text-[#4A4A48]"}`} />
                    </button>
                    {ui.jobs && (
                      <div className="absolute left-0 top-full pt-1 z-50">
                        <div className="bg-white rounded-xl p-1.5 min-w-48 border border-[#E5E5DF]" style={SHADOW}>
                          {item.dropdown.map((sub) =>
                            subLink(
                              sub,
                              `flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors ${isSubActive(sub.href) ? "bg-[#FCFCFA] font-semibold text-[#3B82F6] border-l-2 border-[#3B82F6]" : "font-normal text-[#333332] hover:bg-[#FCFCFA] hover:text-black"}`,
                              "min-w-4.5 h-4.5 px-1 text-[10.5px]",
                              () => set({ jobs: false })
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {!inJobs && <div className={`${BOX} hidden md:flex flex-1 max-w-[340px] h-9`}>{searchBox(14, 15, "text-[13px]", true)}</div>}

            <div className="flex items-center gap-2.5 shrink-0">
              {inJobs && (
                <button type="button" aria-label="Toggle search filters" onClick={() => set({ mobileSearch: !ui.mobileSearch })} className={`lg:hidden relative cursor-pointer ${SQUARE} ${squareState(ui.mobileSearch || hasFilters)}`}>
                  {ui.mobileSearch ? <IoCloseOutline size={18} /> : <IoSearchOutline size={17} />}
                  {hasFilters && !ui.mobileSearch && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#3B82F6] border-2 border-white" />}
                </button>
              )}

              <button type="button" aria-label="Alerts" onClick={() => set({ mobile: false, alerts: !ui.alerts })} className={`relative cursor-pointer ${SQUARE} ${squareState(ui.alerts)}`}>
                <IoNotificationsOutline size={17} />
                <Badge n={totalUnread} cls="absolute -top-1 -right-1 min-w-4 h-4 px-1 text-[9px] border-2 border-white" />
              </button>

              <Link href="/dashboard/messages" aria-label="Messages" className={`${SQUARE} ${squareState(pathname === "/dashboard/messages")}`}>
                <IoChatbubbleOutline size={16} />
              </Link>

              <Link href="/employer" className="hidden sm:flex h-9 px-3.5 rounded-[10px] border border-transparent bg-[#3B82F6] hover:bg-black text-white items-center gap-1.5 text-[13.5px] font-normal transition-colors whitespace-nowrap">
                <IoBriefcaseOutline size={14} />
                <span>For Employers</span>
              </Link>

              <div className="relative" ref={refs.profile}>
                <button type="button" onClick={() => set({ profileMenu: !ui.profileMenu })} className="h-9 pl-1.5 pr-2 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center gap-1.5 transition-colors cursor-pointer">
                  <div className="w-6 h-6 rounded-full bg-[#3B82F6] text-white flex items-center justify-center">
                    <IoPersonCircleOutline size={18} />
                  </div>
                  <IoChevronDown className="w-3 h-3 text-[#4A4A48]" />
                </button>
                {ui.profileMenu && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-[#E5E5DF] py-1 z-50" style={SHADOW}>
                    {MENU_LINKS.map(([label, href]) => (
                      <Link key={href} href={href} onClick={() => set({ profileMenu: false })} className={ROW}>{label}</Link>
                    ))}
                    <button type="button" onClick={() => set({ profileMenu: false, help: true })} className={`${ROW} w-full text-left font-normal bg-transparent border-none cursor-pointer`}>Help</button>
                    <Link href="/dashboard/settings" onClick={() => set({ profileMenu: false })} className={ROW}>Settings</Link>
                    <div className="my-1 border-t border-[#FCFCFA]" />
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut(auth);
                        window.location.href = "/login";
                      }}
                      className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] font-normal text-red-600 hover:bg-red-50 border-none bg-transparent cursor-pointer text-left"
                    >
                      <IoLogOutOutline size={15} /> Logout
                    </button>
                  </div>
                )}
              </div>

              <button type="button" aria-label="Open menu" onClick={() => set({ alerts: false, mobile: !ui.mobile })} className="lg:hidden w-9 h-9 rounded-[10px] border border-[#E5E5DF] flex items-center justify-center text-[#333332] bg-white cursor-pointer">
                {ui.mobile ? <IoCloseOutline size={20} /> : <IoMenuOutline size={20} />}
              </button>
            </div>
          </div>
        </div>

        {inJobs && (
          <div className={`${ui.mobileSearch ? "block" : "hidden"} lg:block border-t border-[#FCFCFA] bg-white`}>
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2">
                <div className={`${BOX} lg:col-span-3 h-10`}>{searchBox(15, 16, "text-[13.5px]", true)}</div>

                <div className={`${BOX} lg:col-span-3 relative h-10`} ref={refs.loc}>
                  <IoLocationOutline size={16} className="text-[#4A4A48] shrink-0" />
                  <input type="text" placeholder='City, state, or "remote"' value={location} onChange={(e) => setLocation(e.target.value)} onFocus={() => setLocFocused(true)} onKeyDown={onEnter} className={`${INPUT} text-[13.5px]`} />
                  {location && (
                    <Clear
                      label="Clear location"
                      size={15}
                      onClick={(e) => {
                        e.stopPropagation();
                        setLocation("");
                        setSuggestions([]);
                        setLocFocused(false);
                        search({ location: "" }, false);
                      }}
                    />
                  )}
                  {(suggestions.length > 0 || loadingSug) && locFocused && (
                    <Panel className="left-0 right-0 overflow-hidden">
                      {loadingSug ? (
                        <div className="px-3.5 py-2.5 text-[13px] text-[#4A4A48] flex items-center gap-2">
                          <div className="w-3 h-3 border-2 border-[#4A4A48] border-t-transparent rounded-full animate-spin" />
                          Searching…
                        </div>
                      ) : (
                        suggestions.map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            onMouseDown={() => {
                              setLocation(s.label);
                              setLocFocused(false);
                              setSuggestions([]);
                              set({ mobileSearch: false });
                              search({ location: s.label });
                            }}
                            className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-left text-black hover:bg-[#FCFCFA] transition-colors border-none bg-transparent cursor-pointer"
                          >
                            <IoLocationOutline size={14} className="text-[#4A4A48] shrink-0" />
                            <span className="truncate">{s.label}</span>
                          </button>
                        ))
                      )}
                    </Panel>
                  )}
                </div>

                <div className="lg:col-span-3 relative" ref={refs.salary}>
                  <div className={`h-10 w-full rounded-[10px] border bg-white flex items-stretch transition-colors ${ui.salary || ui.currency ? "border-[#3B82F6]" : "border-[#E5E5DF] hover:border-neutral-300"}`}>
                    <button type="button" aria-label="Select currency" onClick={() => toggleMenu("currency")} className="w-1/6 min-w-[70px] shrink-0 pl-2.5 pr-1.5 rounded-l-[10px] border-none bg-transparent hover:bg-[#FCFCFA] flex items-center justify-between gap-1 cursor-pointer text-[13px] text-black font-normal transition-colors">
                      <span>{currency}</span>
                      <IoChevronDown className={`w-3 h-3 text-[#4A4A48] shrink-0 transition-transform ${ui.currency ? "rotate-180" : ""}`} />
                    </button>
                    <div className="w-px bg-[#E5E5DF] my-2" />
                    <button type="button" onClick={() => toggleMenu("salary")} className="flex-1 min-w-0 px-3 rounded-r-[10px] border-none bg-transparent flex items-center justify-between gap-2 cursor-pointer">
                      <div className="flex items-center gap-2 min-w-0">
                        <IoCashOutline size={16} className="text-[#4A4A48] shrink-0" />
                        <span className={`text-[13.5px] truncate ${salary ? "text-black font-normal" : "text-[#4A4A48]"}`}>{salary || "Salary range"}</span>
                      </div>
                      <IoChevronDown className={`w-3.5 h-3.5 text-[#4A4A48] shrink-0 transition-transform ${ui.salary ? "rotate-180" : ""}`} />
                    </button>
                  </div>

                  {ui.currency && (
                    <Panel className="left-0 w-56 p-1">
                      <div className="max-h-60 overflow-y-auto">
                        {CURRENCIES.map(([code, name]) => (
                          <Opt
                            key={code}
                            pad="px-3 py-1.5"
                            selected={currency === code}
                            onClick={() => {
                              setCurrency(code);
                              setSalary("");
                              setCustomMin("");
                              setCustomMax("");
                              set({ currency: false });
                              search({ currency: code, salary: "" }, false);
                            }}
                          >
                            {code}
                            <span className="text-[#4A4A48] font-normal"> · {name}</span>
                          </Opt>
                        ))}
                      </div>
                    </Panel>
                  )}

                  {ui.salary && (
                    <Panel className="left-0 w-72 p-1.5">
                      <p className="px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-wide text-[#4A4A48]">{currency} salary range</p>
                      {ranges.map((r) => (
                        <Opt key={r} pad="px-2.5 py-1.5" selected={salary === r} onClick={() => pick(setSalary, "salary", r)}>{r}</Opt>
                      ))}
                      <div className="border-t border-[#FCFCFA] mt-1 pt-2 px-2 pb-1">
                        <p className="px-0.5 pb-1 text-[10.5px] font-medium uppercase tracking-wide text-[#4A4A48]">Enter your own ({unit})</p>
                        <div className="flex items-center gap-1.5">
                          {[["Min", customMin, setCustomMin], ["Max", customMax, setCustomMax]].map(([ph, val, setVal], i) => (
                            <span key={ph} className="contents">
                              {i === 1 && <span className="text-[#4A4A48] text-[12.5px]">-</span>}
                              <input
                                type="number"
                                min="0"
                                inputMode="decimal"
                                placeholder={ph}
                                value={val}
                                onChange={(e) => setVal(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyCustom())}
                                className="w-full h-8 px-2 rounded-lg border border-[#E5E5DF] focus:border-[#3B82F6] outline-none text-[12.5px] text-black placeholder:text-[#4A4A48] bg-white"
                              />
                            </span>
                          ))}
                          <button type="button" onClick={applyCustom} className="h-8 px-2.5 rounded-lg bg-[#3B82F6] text-white text-[12.5px] font-normal border-none cursor-pointer hover:opacity-90 shrink-0">Apply</button>
                        </div>
                      </div>
                      {salary && (
                        <div className="border-t border-[#FCFCFA] mt-1 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSalary("");
                              setCustomMin("");
                              setCustomMax("");
                              set({ salary: false });
                              search({ salary: "" }, false);
                            }}
                            className="w-full px-2.5 py-1 text-left text-[12px] font-normal text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer"
                          >
                            Clear salary
                          </button>
                        </div>
                      )}
                    </Panel>
                  )}
                </div>

                <div className="lg:col-span-3 relative" ref={refs.sort}>
                  <button type="button" onClick={() => toggleMenu("sort")} className={`w-full h-10 px-3 rounded-[10px] border bg-white flex items-center justify-between gap-2 transition-colors cursor-pointer ${ui.sort ? "border-[#3B82F6]" : "border-[#E5E5DF] hover:border-neutral-300"}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <IoFunnelOutline size={15} className="text-[#4A4A48] shrink-0" />
                      <span className={`text-[13.5px] truncate ${sortBy ? "text-black font-normal" : "text-[#4A4A48]"}`}>{sortBy || "Sort results"}</span>
                    </div>
                    <IoChevronDown className={`w-3.5 h-3.5 text-[#4A4A48] shrink-0 transition-transform ${ui.sort ? "rotate-180" : ""}`} />
                  </button>
                  {ui.sort && (
                    <Panel className="right-0 w-48 p-1">
                      {SORTS.map((opt) => (
                        <Opt key={opt} pad="px-3 py-2" selected={sortBy === opt} onClick={() => pick(setSortBy, "sortBy", opt)}>{opt}</Opt>
                      ))}
                    </Panel>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[12.5px] font-medium text-[#333332] mr-1">Popular searches:</span>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setKeyword(tag);
                      set({ mobileSearch: false });
                      search({ keyword: tag });
                    }}
                    className={`px-3 py-0.5 rounded-full text-[12px] transition-colors border border-transparent cursor-pointer ${keyword.trim().toLowerCase() === tag.toLowerCase() ? "bg-[#3B82F6] text-white font-medium" : "bg-[#FCFCFA] text-[#333332] hover:bg-[#3B82F6]/15 hover:text-[#3B82F6]"}`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      <AlertsDrawer open={!!ui.alerts} notifications={notifs} onClose={() => set({ alerts: false })} onNotifClick={handleNotifClick} />

      {ui.mobile && (
        <div className="fixed inset-0 z-60 lg:hidden flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => set({ mobile: false })} />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full bg-white border-l border-[#E5E5DF] flex flex-col justify-between p-4 overflow-y-auto shadow-2xl" style={FONT}>
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E5DF]">
                <span className="text-[13px] font-bold uppercase tracking-wider text-black">Navigation</span>
                <button type="button" aria-label="Close menu" onClick={() => set({ mobile: false })} className="w-8 h-8 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center justify-center text-[#333332] cursor-pointer">
                  <IoCloseOutline size={18} />
                </button>
              </div>

              {!inJobs && (
                <div className={`${BOX} md:hidden h-9`}>
                  <IoSearchOutline size={15} className="text-[#4A4A48] shrink-0" />
                  <input
                    type="text"
                    placeholder="Search roles..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      set({ mobile: false });
                      search();
                    }}
                    className={`${INPUT} text-[13px]`}
                  />
                </div>
              )}

              <nav className="space-y-1">
                {NAV.map((item) => (
                  <div key={item.href} className="space-y-1">
                    <Link href={item.href} onClick={() => set({ mobile: false })} className={`block px-3 py-2 rounded-lg text-[13.5px] transition-colors ${isActive(item.href) ? "bg-[#FCFCFA] font-semibold text-black" : "text-[#333332] hover:bg-[#FCFCFA]"}`}>
                      {item.label}
                    </Link>
                    {item.dropdown && (
                      <div className="pl-3 space-y-1 border-l border-[#E5E5DF] ml-3">
                        {item.dropdown.map((sub) =>
                          subLink(
                            sub,
                            `flex items-center justify-between px-3 py-1.5 rounded-lg text-[12.5px] transition-colors ${isSubActive(sub.href) ? "text-[#3B82F6] font-semibold bg-[#FCFCFA]" : "text-[#4A4A48] hover:text-black hover:bg-[#FCFCFA]"}`,
                            "min-w-4 h-4 px-1 text-[10px]",
                            () => set({ mobile: false })
                          )
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </nav>
            </div>

            <div className="pt-3 border-t border-[#E5E5DF]">
              <Link href="/employer" onClick={() => set({ mobile: false })} className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-[10px] bg-[#3B82F6] hover:bg-black text-[13px] font-normal text-white transition-colors">
                <IoBriefcaseOutline size={14} />
                <span>For Employers</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      <HelpPanel open={!!ui.help} onClose={() => set({ help: false })} role="applicant" />
    </>
  );
}

export default function DashNavbar() {
  return (
    <Suspense fallback={<header className="sticky top-0 z-50 w-full h-14 bg-white border-b border-[#E5E5DF]" />}>
      <DashNavbarInner />
    </Suspense>
  );
}