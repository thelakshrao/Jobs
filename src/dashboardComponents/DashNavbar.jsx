"use client";

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc,
} from "firebase/firestore";
import mainlogo from "@/images/mainlogo.png";
import {
  IoNotificationsOutline,
  IoChatbubbleOutline,
  IoPersonCircleOutline,
  IoLogOutOutline,
  IoSearchOutline,
  IoLocationOutline,
  IoMailOutline,
  IoChevronDown,
  IoCloseCircle,
  IoCashOutline,
  IoFunnelOutline,
  IoMenuOutline,
  IoCloseOutline,
  IoCheckmark,
  IoBriefcaseOutline,
} from "react-icons/io5";
import HelpPanel from "@/employerComponets/HelpPanel";
import useNewRecommendedJobs from "@/dashboardComponents/useNewRecommendedJobs";

const FONT_STACK = "Arial, Helvetica, sans-serif";

const primaryNavLinks = [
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

const DEFAULT_POPULAR_TAGS = [
  "Software Developer",
  "Full Stack Developer",
  "Frontend Developer",
  "Web Developer",
  "React Developer",
  "Backend Developer",
];

const ROLE_KEYWORDS_IN_TEXT = [
  "Full Stack Developer",
  "Software Engineer",
  "Software Developer",
  "Frontend Developer",
  "Backend Developer",
  "Web Developer",
  "React Developer",
  "Next.js",
  "Node.js",
  "Python Developer",
  "Java Developer",
  "UI/UX Designer",
  "Data Analyst",
];

const CURRENCIES = [
  { code: "INR", name: "Indian Rupee" },
  { code: "USD", name: "US Dollar" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British Pound" },
  { code: "AED", name: "UAE Dirham" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "SGD", name: "Singapore Dollar" },
  { code: "SAR", name: "Saudi Riyal" },
  { code: "QAR", name: "Qatari Riyal" },
  { code: "JPY", name: "Japanese Yen" },
  { code: "KRW", name: "South Korean Won" },
];

function getSalaryUnit(curr) {
  return curr === "INR" ? "LPA" : "/ mo";
}

function getSalaryRangesForCurrency(curr) {
  if (curr === "INR") {
    return [
      "INR 3 - 6 LPA",
      "INR 6 - 12 LPA",
      "INR 12 - 24 LPA",
      "INR 24+ LPA",
    ];
  }
  if (curr === "JPY") {
    return [
      "JPY 300k - 500k / mo",
      "JPY 500k - 800k / mo",
      "JPY 800k - 1.2M / mo",
      "JPY 1.2M+ / mo",
    ];
  }
  if (curr === "KRW") {
    return [
      "KRW 3M - 5M / mo",
      "KRW 5M - 8M / mo",
      "KRW 8M - 12M / mo",
      "KRW 12M+ / mo",
    ];
  }
  return [
    `${curr} 2k - 5k / mo`,
    `${curr} 5k - 10k / mo`,
    `${curr} 10k - 18k / mo`,
    `${curr} 18k+ / mo`,
  ];
}

const SORT_OPTIONS = ["Latest", "Highest Salary", "Most Relevant"];

const ALLOWED_PLACE_TYPES = new Set([
  "country",
  "state",
  "city",
  "town",
  "district",
  "county",
]);

const PLACE_ALIASES = [
  {
    names: ["gurgaon", "gurugram"],
    state: "haryana",
    label: "Gurugram, Haryana, India",
    prefixes: ["gurug", "gurga"],
  },
];

function buildProfilePopularTags(userData) {
  if (!userData) return DEFAULT_POPULAR_TAGS;

  const collected = [];
  const seen = new Set();

  const addTag = (raw) => {
    if (!raw || typeof raw !== "string") return;
    const cleaned = raw.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      collected.push(cleaned);
    }
  };

  if (Array.isArray(userData.lookingForRoles)) {
    userData.lookingForRoles.forEach(addTag);
  }
  if (userData.freelanceRole) {
    addTag(userData.freelanceRole);
  }

  const combinedText = `${userData.bio || ""} ${userData.description || ""}`.toLowerCase();
  if (combinedText.trim()) {
    ROLE_KEYWORDS_IN_TEXT.forEach((kw) => {
      if (combinedText.includes(kw.toLowerCase())) {
        addTag(kw);
      }
    });
  }

  if (Array.isArray(userData.skills)) {
    userData.skills.forEach(addTag);
  }

  return collected.length > 0 ? collected.slice(0, 8) : DEFAULT_POPULAR_TAGS;
}

function timeAgo(ts) {
  if (!ts) return "";
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function AlertsDrawer({ open, notifications, onClose, onNotifClick }) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const hasNotifications = notifications.length > 0;

  return (
    <div className="fixed inset-0 z-60 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40"
        onClick={onClose}
      />
      <aside
        className="relative z-10 w-80 sm:w-96 max-w-[88vw] h-full bg-white border-l border-[#E5E5DF] flex flex-col justify-between overflow-hidden shadow-2xl text-black"
        style={{ fontFamily: FONT_STACK }}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E5DF] shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold text-black">
              Alerts
            </span>
            {hasNotifications && (
              <span className="px-2 py-0.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] text-[11px] font-semibold">
                {notifications.length} unread
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts"
            className="w-8 h-8 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center justify-center text-[#333332] hover:text-black cursor-pointer transition-colors"
          >
            <IoCloseOutline size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!hasNotifications ? (
            <div className="h-full flex flex-col items-center justify-center py-16 px-6 text-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FCFCFA] border border-[#E5E5DF] flex items-center justify-center">
                <IoNotificationsOutline size={22} className="text-[#4A4A48]" />
              </div>
              <p className="text-[13.5px] font-medium text-black">
                No new alerts
              </p>
              <p className="text-[12px] text-[#4A4A48]">
                Unread employer messages and updates will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#FCFCFA]">
              {notifications.map((n) => (
                <button
                  key={n.convId}
                  type="button"
                  onClick={() => {
                    onNotifClick(n.convId);
                    onClose();
                  }}
                  style={{ fontFamily: FONT_STACK }}
                  className="w-full flex items-start gap-3 px-4 py-3.5 hover:bg-[#FCFCFA] border-none bg-transparent cursor-pointer text-left transition-colors font-normal"
                >
                  <div className="w-8 h-8 rounded-full bg-[#3B82F6]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <IoMailOutline size={15} className="text-[#3B82F6]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-black truncate">
                      {n.senderName || "Employer"}
                      {n.company ? (
                        <span className="text-[12px] font-normal text-[#3B82F6] ml-1">
                          · {n.company}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[12px] font-normal text-[#4A4A48] line-clamp-2 mt-0.5">
                      {n.lastMessage || "Sent you a message"}
                    </p>
                    <p className="text-[11px] font-normal text-[#5A5A58] mt-1">
                      {timeAgo(n.lastMessageAt)}
                    </p>
                  </div>
                  {n.unread > 0 && (
                    <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#3B82F6] text-white text-[10px] font-medium flex items-center justify-center mt-0.5">
                      {n.unread > 9 ? "9+" : n.unread}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#E5E5DF] bg-white shrink-0">
          <Link
            href="/dashboard/messages"
            onClick={onClose}
            className="flex items-center justify-center w-full py-2.5 rounded-[10px] bg-[#3B82F6] hover:bg-black text-[13px] font-normal text-white transition-colors"
          >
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

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [jobsDropdownOpen, setJobsDropdownOpen] = useState(false);
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false);
  const [salaryMenuOpen, setSalaryMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const [popularTags, setPopularTags] = useState(DEFAULT_POPULAR_TAGS);

  const [msgNotifs, setMsgNotifs] = useState([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const newRecCount = useNewRecommendedJobs(pathname);
  const senderCache = useRef({});

  const [keyword, setKeyword] = useState("");
  const [location, setLocation] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [salary, setSalary] = useState("");
  const [customMin, setCustomMin] = useState("");
  const [customMax, setCustomMax] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [locationFocused, setLocationFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const locationRef = useRef(null);
  const debounceRef = useRef(null);
  const profileRef = useRef(null);
  const salaryRef = useRef(null);
  const sortRef = useRef(null);
  const jobsNavRef = useRef(null);

  const isJobsSection =
    pathname.startsWith("/dashboard/jobs") ||
    pathname === "/dashboard/saved-jobs" ||
    pathname.startsWith("/dashboard/saved-jobs/");

  const activeSalaryRanges = useMemo(
    () => getSalaryRangesForCurrency(currency),
    [currency]
  );

  useEffect(() => {
    setJobsDropdownOpen(false);
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setAlertsOpen(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    let unsubConvs = null;
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (unsubConvs) {
        unsubConvs();
        unsubConvs = null;
      }
      if (!user) {
        setMsgNotifs([]);
        setTotalUnread(0);
        setPopularTags(DEFAULT_POPULAR_TAGS);
        return;
      }

      try {
        const userDocSnap = await getDoc(doc(db, "users", user.uid));
        if (userDocSnap.exists()) {
          setPopularTags(buildProfilePopularTags(userDocSnap.data()));
        }
      } catch (err) {
        console.error("Failed to fetch user profile tags:", err);
      }

      const q = query(
        collection(db, "conversations"),
        where("participants", "array-contains", user.uid)
      );
      unsubConvs = onSnapshot(q, async (snap) => {
        const convs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(
            (c) =>
              c.participantRoles?.[user.uid] === "applicant" ||
              !c.participantRoles
          );
        const unreadConvs = convs.filter(
          (c) => (c.unreadCount?.[user.uid] || 0) > 0
        );
        const notifs = await Promise.all(
          unreadConvs.map(async (c) => {
            const otherUid = c.participants?.find((p) => p !== user.uid);
            if (!otherUid) return null;
            if (!senderCache.current[otherUid]) {
              try {
                if (c.companyName || c.companyId) {
                  let compName = c.companyName || "";
                  if (!compName && c.companyId) {
                    try {
                      const compSnap = await getDoc(
                        doc(db, "companies", c.companyId)
                      );
                      if (compSnap.exists())
                        compName = compSnap.data()?.company || "";
                    } catch { }
                  }
                  senderCache.current[otherUid] = {
                    name: compName || "Employer",
                    company: compName || "",
                  };
                } else {
                  const userSnap = await getDoc(doc(db, "users", otherUid));
                  if (userSnap.exists()) {
                    const d = userSnap.data();
                    senderCache.current[otherUid] = {
                      name:
                        `${d.firstName || ""} ${d.lastName || ""}`.trim() ||
                        d.name ||
                        "User",
                      company: "",
                    };
                  } else {
                    senderCache.current[otherUid] = {
                      name: "Employer",
                      company: "",
                    };
                  }
                }
              } catch {
                senderCache.current[otherUid] = {
                  name: "Employer",
                  company: "",
                };
              }
            }
            const sender = senderCache.current[otherUid] || {};
            return {
              convId: c.id,
              senderName: sender.name || "Employer",
              company: sender.company || "",
              lastMessage: c.lastMessage || "",
              lastMessageAt: c.lastMessageAt,
              unread: c.unreadCount?.[user.uid] || 0,
            };
          })
        );
        const validNotifs = notifs.filter(Boolean).sort((a, b) => {
          const aTime = a.lastMessageAt?.toDate?.() || new Date(0);
          const bTime = b.lastMessageAt?.toDate?.() || new Date(0);
          return bTime - aTime;
        });
        setMsgNotifs(validNotifs);
        setTotalUnread(validNotifs.reduce((s, n) => s + n.unread, 0));
      });
    });
    return () => {
      if (unsubConvs) unsubConvs();
      unsub();
    };
  }, []);

  const fetchSuggestions = useCallback((value) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = value.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const lower = trimmed.toLowerCase();
        const presetMatches = [];

        if ("remote".startsWith(lower)) {
          presetMatches.push({ label: "Remote", raw: "Remote" });
        }
        PLACE_ALIASES.forEach((alias) => {
          if (alias.prefixes.some((p) => lower.startsWith(p))) {
            presetMatches.push({ label: alias.label, raw: alias.label });
          }
        });

        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=10&lang=en`
        );
        const data = await res.json();

        const formatted = (data.features || [])
          .filter((f) => {
            const p = f.properties || {};
            if (/\d/.test(p.name || "")) return false;

            const nameLower = (p.name || "").toLowerCase();
            const stateLower = (p.state || "").toLowerCase();
            const clash = PLACE_ALIASES.some(
              (alias) =>
                alias.names.includes(nameLower) && stateLower !== alias.state
            );
            if (clash) return false;

            return (
              ALLOWED_PLACE_TYPES.has(p.type) ||
              ALLOWED_PLACE_TYPES.has(p.osm_value)
            );
          })
          .map((f) => {
            const p = f.properties || {};
            if (p.type === "country") {
              return { label: p.name || p.country, raw: p.name };
            }
            const parts = [
              p.name || p.city || p.town || p.district,
              p.state,
              p.country,
            ].filter(Boolean);
            const dedupedParts = parts.filter(
              (part, idx) =>
                idx === 0 || part.toLowerCase() !== parts[idx - 1].toLowerCase()
            );
            return {
              label: dedupedParts.join(", "),
              raw: dedupedParts.join(", "),
            };
          });

        const combined = [...presetMatches, ...formatted].filter(
          (item) => item.label
        );
        const unique = [
          ...new Map(
            combined.map((s) => [s.label.toLowerCase(), s])
          ).values(),
        ];

        setSuggestions(unique.slice(0, 7));
      } catch {
        setSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 280);
  }, []);

  useEffect(() => {
    fetchSuggestions(location);
  }, [location, fetchSuggestions]);

  useEffect(() => {
    if (!locationFocused) setSuggestions([]);
  }, [locationFocused]);

  useEffect(() => {
    const handler = (e) => {
      if (locationRef.current && !locationRef.current.contains(e.target)) {
        setLocationFocused(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
      if (salaryRef.current && !salaryRef.current.contains(e.target)) {
        setSalaryMenuOpen(false);
        setCurrencyMenuOpen(false);
      }
      if (sortRef.current && !sortRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (jobsNavRef.current && !jobsNavRef.current.contains(e.target)) {
        setJobsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSearch = (overrideParams = {}, shouldNavigate = true) => {
    const qVal =
      overrideParams.keyword !== undefined ? overrideParams.keyword : keyword;
    const locVal =
      overrideParams.location !== undefined
        ? overrideParams.location
        : location;
    const salVal =
      overrideParams.salary !== undefined ? overrideParams.salary : salary;
    const curVal =
      overrideParams.currency !== undefined
        ? overrideParams.currency
        : currency;
    const sortVal =
      overrideParams.sortBy !== undefined ? overrideParams.sortBy : sortBy;

    window.dispatchEvent(
      new CustomEvent("jobSearch", {
        detail: {
          title: qVal,
          location: locVal,
          salary: salVal,
          currency: curVal,
          sortBy: sortVal || "Latest",
        },
      })
    );

    if (!shouldNavigate) return;

    const params = new URLSearchParams();
    if (qVal) params.set("q", qVal);
    if (locVal) params.set("location", locVal);
    if (salVal) {
      params.set("salary", salVal);
      params.set("currency", curVal);
    }
    if (sortVal) params.set("sort", sortVal);
    router.push(`/dashboard/jobs?${params.toString()}`);
  };

  const handleClearKeyword = (e) => {
    e.stopPropagation();
    setKeyword("");
    handleSearch({ keyword: "" }, false);
  };

  const handleClearLocation = (e) => {
    e.stopPropagation();
    setLocation("");
    setSuggestions([]);
    setLocationFocused(false);
    handleSearch({ location: "" }, false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      setLocationFocused(false);
      setMobileSearchOpen(false);
      handleSearch({}, true);
    }
  };

  const selectSuggestion = (label) => {
    setLocation(label);
    setLocationFocused(false);
    setSuggestions([]);
    setMobileSearchOpen(false);
    handleSearch({ location: label }, true);
  };

  const handleTagClick = (tag) => {
    setKeyword(tag);
    setMobileSearchOpen(false);
    handleSearch({ keyword: tag }, true);
  };

  const handleNotifClick = (convId) => {
    router.push(`/dashboard/messages?conv=${convId}`);
  };

  const handleLogout = async () => {
    await signOut(auth);
    window.location.href = "/login";
  };

  const handleCurrencySelect = (code) => {
    setCurrency(code);
    setSalary("");
    setCustomMin("");
    setCustomMax("");
    setCurrencyMenuOpen(false);
    handleSearch({ currency: code, salary: "" }, false);
  };

  const handleApplyCustomSalary = () => {
    const min = customMin.trim();
    const max = customMax.trim();
    if (!min && !max) return;
    const unit = getSalaryUnit(currency);
    let label;
    if (min && max) label = `${currency} ${min} - ${max} ${unit}`;
    else if (min) label = `${currency} ${min}+ ${unit}`;
    else label = `${currency} up to ${max} ${unit}`;
    setSalary(label);
    setSalaryMenuOpen(false);
    setMobileSearchOpen(false);
    handleSearch({ salary: label }, true);
  };

  const handleCustomKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleApplyCustomSalary();
    }
  };

  const isNavActive = (href) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/dashboard/jobs") return isJobsSection;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isSubItemActive = (subHref) => {
    if (subHref.startsWith("/dashboard/saved-jobs")) {
      if (pathname !== "/dashboard/saved-jobs") return false;
      const currentTab = searchParams.get("tab") || "Saved";
      return subHref.includes(`tab=${currentTab}`);
    }
    return pathname === subHref;
  };

  const hasActiveFilters = Boolean(
    keyword.trim() || location.trim() || salary.trim() || sortBy.trim()
  );

  return (
    <>
      <header
        className="sticky top-0 z-50 w-full bg-white border-b border-[#E5E5DF] text-black"
        style={{ fontFamily: FONT_STACK }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/dashboard" className="flex items-center shrink-0">
            <Image
              src={mainlogo}
              alt="Logo"
              height={32}
              className="h-8 w-auto object-contain"
              priority
            />
          </Link>

          <div className="flex items-center gap-2.5 lg:gap-5 flex-1 justify-end min-w-0 h-full">
            <nav className="hidden lg:flex items-center gap-6 h-full shrink-0">
              {primaryNavLinks.map((item) => {
                const active = isNavActive(item.href);
                const hasDropdown = Boolean(item.dropdown);
                const isJobs = item.href === "/dashboard/jobs";

                if (hasDropdown) {
                  return (
                    <div
                      key={item.href}
                      ref={jobsNavRef}
                      className="relative h-full flex items-center"
                      onMouseEnter={() => setJobsDropdownOpen(true)}
                      onMouseLeave={() => setJobsDropdownOpen(false)}
                    >
                      <button
                        type="button"
                        onClick={() => setJobsDropdownOpen((prev) => !prev)}
                        style={{ fontFamily: FONT_STACK }}
                        className={`h-full flex items-center gap-1 text-[14px] bg-transparent border-none cursor-pointer transition-colors whitespace-nowrap ${active
                          ? "font-semibold text-black"
                          : "font-normal text-[#4A4A48] hover:text-black"
                          }`}
                      >
                        <span>{item.label}</span>
                        {isJobs && newRecCount > 0 && (
                          <span className="ml-1 px-1.5 py-0 rounded-full bg-[#3B82F6] text-white text-[10px] font-medium leading-4">
                            {newRecCount > 9 ? "9+" : newRecCount}
                          </span>
                        )}
                        <IoChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${jobsDropdownOpen ? "rotate-180" : ""
                            } ${active ? "text-black" : "text-[#4A4A48]"}`}
                        />
                      </button>

                      {jobsDropdownOpen && (
                        <div className="absolute left-0 top-full pt-1 z-50">
                          <div
                            className="bg-white rounded-xl p-1.5 min-w-48 border border-[#E5E5DF]"
                            style={{
                              boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                              fontFamily: FONT_STACK,
                            }}
                          >
                            {item.dropdown.map((sub) => {
                              const subActive = isSubItemActive(sub.href);
                              return (
                                <Link
                                  key={sub.href}
                                  href={sub.href}
                                  onClick={() => setJobsDropdownOpen(false)}
                                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors ${subActive
                                    ? "bg-[#FCFCFA] font-semibold text-[#3B82F6] border-l-2 border-[#3B82F6]"
                                    : "font-normal text-[#333332] hover:bg-[#FCFCFA] hover:text-black"
                                    }`}
                                >
                                  <span>{sub.label}</span>
                                  {sub.href === "/dashboard/jobs/recommended" &&
                                    newRecCount > 0 && (
                                      <span className="min-w-4.5 h-4.5 px-1 rounded-full bg-[#3B82F6] text-white text-[10.5px] font-medium flex items-center justify-center">
                                        {newRecCount > 9 ? "9+" : newRecCount}
                                      </span>
                                    )}
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{ fontFamily: FONT_STACK }}
                    className={`h-full flex items-center text-[14px] transition-colors whitespace-nowrap ${active
                      ? "font-semibold text-black"
                      : "font-normal text-[#4A4A48] hover:text-black"
                      }`}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {!isJobsSection && (
              <div className="hidden md:flex flex-1 max-w-[340px] h-9 px-3 rounded-[10px] border border-[#E5E5DF] focus-within:border-[#3B82F6] bg-white items-center gap-2 transition-colors">
                <IoSearchOutline
                  size={15}
                  className="text-[#4A4A48] shrink-0"
                />
                <input
                  type="text"
                  placeholder="Search for role, skill, or keyword"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={handleKeyDown}
                  style={{ fontFamily: FONT_STACK }}
                  className="w-full bg-transparent outline-none text-[13px] text-black placeholder:text-[#4A4A48]"
                />
                {keyword && (
                  <button
                    type="button"
                    onClick={handleClearKeyword}
                    aria-label="Clear search"
                    className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center"
                  >
                    <IoCloseCircle size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5 shrink-0">
              {isJobsSection && (
                <button
                  type="button"
                  aria-label="Toggle search filters"
                  onClick={() => setMobileSearchOpen((p) => !p)}
                  className={`lg:hidden relative w-9 h-9 rounded-[10px] border transition-colors flex items-center justify-center cursor-pointer ${mobileSearchOpen || hasActiveFilters
                    ? "bg-[#FCFCFA] border-[#3B82F6] text-[#3B82F6]"
                    : "bg-white border-[#E5E5DF] text-[#333332] hover:bg-[#FCFCFA] hover:text-black"
                    }`}
                >
                  {mobileSearchOpen ? (
                    <IoCloseOutline size={18} />
                  ) : (
                    <IoSearchOutline size={17} />
                  )}
                  {hasActiveFilters && !mobileSearchOpen && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#3B82F6] border-2 border-white" />
                  )}
                </button>
              )}

              <button
                type="button"
                aria-label="Alerts"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAlertsOpen((p) => !p);
                }}
                style={{ fontFamily: FONT_STACK }}
                className={`relative w-9 h-9 rounded-[10px] border transition-colors flex items-center justify-center cursor-pointer ${alertsOpen
                  ? "bg-[#FCFCFA] border-[#3B82F6] text-[#3B82F6]"
                  : "bg-white border-[#E5E5DF] text-[#333332] hover:bg-[#FCFCFA] hover:text-black"
                  }`}
              >
                <IoNotificationsOutline size={17} />
                {totalUnread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#3B82F6] text-white text-[9px] font-medium flex items-center justify-center border-2 border-white">
                    {totalUnread > 9 ? "9+" : totalUnread}
                  </span>
                )}
              </button>

              <Link
                href="/dashboard/messages"
                aria-label="Messages"
                className={`w-9 h-9 rounded-[10px] border transition-colors flex items-center justify-center ${pathname === "/dashboard/messages"
                  ? "bg-[#FCFCFA] border-[#3B82F6] text-[#3B82F6]"
                  : "bg-white border-[#E5E5DF] text-[#333332] hover:bg-[#FCFCFA] hover:text-black"
                  }`}
              >
                <IoChatbubbleOutline size={16} />
              </Link>

              <Link
                href="/employer"
                style={{ fontFamily: FONT_STACK }}
                className="hidden sm:flex h-9 px-3.5 rounded-[10px] border border-transparent bg-[#3B82F6] hover:bg-[#000000] text-white items-center gap-1.5 text-[13.5px] font-normal transition-colors whitespace-nowrap"
              >
                <IoBriefcaseOutline size={14} className="text-white" />
                <span>For Employers</span>
              </Link>

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((p) => !p)}
                  style={{ fontFamily: FONT_STACK }}
                  className="h-9 pl-1.5 pr-2 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-[#3B82F6] text-white flex items-center justify-center">
                    <IoPersonCircleOutline size={18} />
                  </div>
                  <IoChevronDown className="w-3 h-3 text-[#4A4A48]" />
                </button>

                {profileMenuOpen && (
                  <div
                    className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-[#E5E5DF] py-1 z-50"
                    style={{
                      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                      fontFamily: FONT_STACK,
                    }}
                  >
                    <Link
                      href="/dashboard/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors"
                    >
                      My Profile
                    </Link>
                    <Link
                      href="/"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors"
                    >
                      Jobs Abroad
                    </Link>
                    <Link
                      href="/blogs"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors"
                    >
                      Blogs
                    </Link>
                    <Link
                      href="/faqs"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors"
                    >
                      FAQs
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setHelpOpen(true);
                      }}
                      style={{ fontFamily: FONT_STACK }}
                      className="block w-full text-left px-3.5 py-2 text-[13px] font-normal text-[#333332] hover:bg-[#FCFCFA] hover:text-black bg-transparent border-none cursor-pointer transition-colors"
                    >
                      Help
                    </button>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-3.5 py-2 text-[13px] text-[#333332] hover:bg-[#FCFCFA] hover:text-black transition-colors"
                    >
                      Settings
                    </Link>
                    <div className="my-1 border-t border-[#FCFCFA]" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      style={{ fontFamily: FONT_STACK }}
                      className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] font-normal text-red-600 hover:bg-red-50 border-none bg-transparent cursor-pointer text-left"
                    >
                      <IoLogOutOutline size={15} /> Logout
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                aria-label="Open menu"
                onClick={() => {
                  setAlertsOpen(false);
                  setMobileMenuOpen((p) => !p);
                }}
                className="lg:hidden w-9 h-9 rounded-[10px] border border-[#E5E5DF] flex items-center justify-center text-[#333332] bg-white cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <IoCloseOutline size={20} />
                ) : (
                  <IoMenuOutline size={20} />
                )}
              </button>
            </div>
          </div>
        </div>

        {isJobsSection && (
          <div
            className={`${mobileSearchOpen ? "block" : "hidden"
              } lg:block border-t border-[#FCFCFA] bg-white`}
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2">
                <div className="lg:col-span-3 h-10 px-3 rounded-[10px] border border-[#E5E5DF] focus-within:border-[#3B82F6] bg-white flex items-center gap-2 transition-colors">
                  <IoSearchOutline
                    size={16}
                    className="text-[#4A4A48] shrink-0"
                  />
                  <input
                    type="text"
                    placeholder="Search for role, skill, or keyword"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={handleKeyDown}
                    style={{ fontFamily: FONT_STACK }}
                    className="w-full bg-transparent outline-none text-[13.5px] text-black placeholder:text-[#4A4A48]"
                  />
                  {keyword && (
                    <button
                      type="button"
                      onClick={handleClearKeyword}
                      aria-label="Clear role search"
                      className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center"
                    >
                      <IoCloseCircle size={15} />
                    </button>
                  )}
                </div>

                <div
                  className="lg:col-span-3 relative h-10 px-3 rounded-[10px] border border-[#E5E5DF] focus-within:border-[#3B82F6] bg-white flex items-center gap-2 transition-colors"
                  ref={locationRef}
                >
                  <IoLocationOutline
                    size={16}
                    className="text-[#4A4A48] shrink-0"
                  />
                  <input
                    type="text"
                    placeholder='City, state, or "remote"'
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    onFocus={() => setLocationFocused(true)}
                    onKeyDown={handleKeyDown}
                    style={{ fontFamily: FONT_STACK }}
                    className="w-full bg-transparent outline-none text-[13.5px] text-black placeholder:text-[#4A4A48]"
                  />
                  {location && (
                    <button
                      type="button"
                      onClick={handleClearLocation}
                      aria-label="Clear location"
                      className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center"
                    >
                      <IoCloseCircle size={15} />
                    </button>
                  )}

                  {(suggestions.length > 0 || suggestionsLoading) &&
                    locationFocused && (
                      <div
                        className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#E5E5DF] overflow-hidden z-50"
                        style={{
                          boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                          fontFamily: FONT_STACK,
                        }}
                      >
                        {suggestionsLoading ? (
                          <div className="px-3.5 py-2.5 text-[13px] text-[#4A4A48] flex items-center gap-2">
                            <div className="w-3 h-3 border-2 border-[#4A4A48] border-t-transparent rounded-full animate-spin" />
                            Searching…
                          </div>
                        ) : (
                          suggestions.map((s) => (
                            <button
                              key={s.label}
                              type="button"
                              onMouseDown={() => selectSuggestion(s.label)}
                              style={{ fontFamily: FONT_STACK }}
                              className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-left text-black hover:bg-[#FCFCFA] transition-colors border-none bg-transparent cursor-pointer"
                            >
                              <IoLocationOutline
                                size={14}
                                className="text-[#4A4A48] shrink-0"
                              />
                              <span className="truncate">{s.label}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                </div>

                <div className="lg:col-span-3 relative" ref={salaryRef}>
                  <div
                    className={`h-10 w-full rounded-[10px] border bg-white flex items-stretch transition-colors ${salaryMenuOpen || currencyMenuOpen
                      ? "border-[#3B82F6]"
                      : "border-[#E5E5DF] hover:border-neutral-300"
                      }`}
                  >
                    <button
                      type="button"
                      aria-label="Select currency"
                      onClick={() => {
                        setCurrencyMenuOpen((p) => !p);
                        setSalaryMenuOpen(false);
                        setSortMenuOpen(false);
                      }}
                      style={{ fontFamily: FONT_STACK }}
                      className="w-1/6 min-w-[70px] shrink-0 pl-2.5 pr-1.5 rounded-l-[10px] border-none bg-transparent hover:bg-[#FCFCFA] flex items-center justify-between gap-1 cursor-pointer text-[13px] text-black font-normal transition-colors"
                    >
                      <span>{currency}</span>
                      <IoChevronDown
                        className={`w-3 h-3 text-[#4A4A48] shrink-0 transition-transform ${currencyMenuOpen ? "rotate-180" : ""
                          }`}
                      />
                    </button>

                    <div className="w-px bg-[#E5E5DF] my-2" />

                    <button
                      type="button"
                      onClick={() => {
                        setSalaryMenuOpen((p) => !p);
                        setCurrencyMenuOpen(false);
                        setSortMenuOpen(false);
                      }}
                      style={{ fontFamily: FONT_STACK }}
                      className="flex-1 min-w-0 px-3 rounded-r-[10px] border-none bg-transparent flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <IoCashOutline
                          size={16}
                          className="text-[#4A4A48] shrink-0"
                        />
                        <span
                          className={`text-[13.5px] truncate ${salary
                            ? "text-black font-normal"
                            : "text-[#4A4A48]"
                            }`}
                        >
                          {salary || "Salary range"}
                        </span>
                      </div>
                      <IoChevronDown
                        className={`w-3.5 h-3.5 text-[#4A4A48] shrink-0 transition-transform ${salaryMenuOpen ? "rotate-180" : ""
                          }`}
                      />
                    </button>
                  </div>

                  {currencyMenuOpen && (
                    <div
                      className="absolute top-full left-0 w-56 mt-1.5 bg-white rounded-xl border border-[#E5E5DF] p-1 z-50"
                      style={{
                        boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                        fontFamily: FONT_STACK,
                      }}
                    >
                      <div className="max-h-60 overflow-y-auto">
                        {CURRENCIES.map((c) => {
                          const selected = currency === c.code;
                          return (
                            <button
                              key={c.code}
                              type="button"
                              onClick={() => handleCurrencySelect(c.code)}
                              style={{ fontFamily: FONT_STACK }}
                              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[13px] text-left border-none cursor-pointer transition-colors ${selected
                                ? "bg-[#FCFCFA] font-medium text-[#3B82F6]"
                                : "bg-transparent text-black hover:bg-[#FCFCFA]"
                                }`}
                            >
                              <span>
                                {c.code}
                                <span className="text-[#4A4A48] font-normal">
                                  {" "}
                                  · {c.name}
                                </span>
                              </span>
                              {selected && (
                                <IoCheckmark
                                  size={14}
                                  className="text-[#3B82F6] shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {salaryMenuOpen && (
                    <div
                      className="absolute top-full left-0 w-72 mt-1.5 bg-white rounded-xl border border-[#E5E5DF] p-1.5 z-50"
                      style={{
                        boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                        fontFamily: FONT_STACK,
                      }}
                    >
                      <p className="px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-wide text-[#4A4A48]">
                        {currency} salary range
                      </p>
                      {activeSalaryRanges.map((rangeLabel) => {
                        const selected = salary === rangeLabel;
                        return (
                          <button
                            key={rangeLabel}
                            type="button"
                            onClick={() => {
                              setSalary(rangeLabel);
                              setSalaryMenuOpen(false);
                              setMobileSearchOpen(false);
                              handleSearch({ salary: rangeLabel }, true);
                            }}
                            style={{ fontFamily: FONT_STACK }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-left border-none cursor-pointer transition-colors ${selected
                              ? "bg-[#FCFCFA] font-medium text-[#3B82F6]"
                              : "bg-transparent text-black hover:bg-[#FCFCFA]"
                              }`}
                          >
                            <span>{rangeLabel}</span>
                            {selected && (
                              <IoCheckmark
                                size={14}
                                className="text-[#3B82F6]"
                              />
                            )}
                          </button>
                        );
                      })}

                      <div className="border-t border-[#FCFCFA] mt-1 pt-2 px-2 pb-1">
                        <p className="px-0.5 pb-1 text-[10.5px] font-medium uppercase tracking-wide text-[#4A4A48]">
                          Enter your own ({getSalaryUnit(currency)})
                        </p>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            inputMode="decimal"
                            placeholder="Min"
                            value={customMin}
                            onChange={(e) => setCustomMin(e.target.value)}
                            onKeyDown={handleCustomKeyDown}
                            style={{ fontFamily: FONT_STACK }}
                            className="w-full h-8 px-2 rounded-lg border border-[#E5E5DF] focus:border-[#3B82F6] outline-none text-[12.5px] text-black placeholder:text-[#4A4A48] bg-white"
                          />
                          <span className="text-[#4A4A48] text-[12.5px]">
                            -
                          </span>
                          <input
                            type="number"
                            min="0"
                            inputMode="decimal"
                            placeholder="Max"
                            value={customMax}
                            onChange={(e) => setCustomMax(e.target.value)}
                            onKeyDown={handleCustomKeyDown}
                            style={{ fontFamily: FONT_STACK }}
                            className="w-full h-8 px-2 rounded-lg border border-[#E5E5DF] focus:border-[#3B82F6] outline-none text-[12.5px] text-black placeholder:text-[#4A4A48] bg-white"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCustomSalary}
                            style={{ fontFamily: FONT_STACK }}
                            className="h-8 px-2.5 rounded-lg bg-[#3B82F6] text-white text-[12.5px] font-normal border-none cursor-pointer hover:opacity-90 shrink-0"
                          >
                            Apply
                          </button>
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
                              setSalaryMenuOpen(false);
                              handleSearch({ salary: "" }, false);
                            }}
                            style={{ fontFamily: FONT_STACK }}
                            className="w-full px-2.5 py-1 text-left text-[12px] font-normal text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer"
                          >
                            Clear salary
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-3 relative" ref={sortRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setSortMenuOpen((p) => !p);
                      setSalaryMenuOpen(false);
                      setCurrencyMenuOpen(false);
                    }}
                    style={{ fontFamily: FONT_STACK }}
                    className={`w-full h-10 px-3 rounded-[10px] border bg-white flex items-center justify-between gap-2 transition-colors cursor-pointer ${sortMenuOpen
                      ? "border-[#3B82F6]"
                      : "border-[#E5E5DF] hover:border-neutral-300"
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <IoFunnelOutline
                        size={15}
                        className="text-[#4A4A48] shrink-0"
                      />
                      <span
                        className={`text-[13.5px] truncate ${sortBy
                          ? "text-black font-normal"
                          : "text-[#4A4A48]"
                          }`}
                      >
                        {sortBy || "Sort results"}
                      </span>
                    </div>
                    <IoChevronDown
                      className={`w-3.5 h-3.5 text-[#4A4A48] shrink-0 transition-transform ${sortMenuOpen ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  {sortMenuOpen && (
                    <div
                      className="absolute top-full right-0 w-48 mt-1.5 bg-white rounded-xl border border-[#E5E5DF] p-1 z-50"
                      style={{
                        boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                        fontFamily: FONT_STACK,
                      }}
                    >
                      {SORT_OPTIONS.map((opt) => {
                        const selected = sortBy === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setSortBy(opt);
                              setSortMenuOpen(false);
                              setMobileSearchOpen(false);
                              handleSearch({ sortBy: opt }, true);
                            }}
                            style={{ fontFamily: FONT_STACK }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] text-left border-none cursor-pointer transition-colors ${selected
                              ? "bg-[#FCFCFA] font-medium text-[#3B82F6]"
                              : "bg-transparent text-black hover:bg-[#FCFCFA]"
                              }`}
                          >
                            <span>{opt}</span>
                            {selected && (
                              <IoCheckmark
                                size={14}
                                className="text-[#3B82F6]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[12.5px] font-medium text-[#333332] mr-1">
                  Popular searches:
                </span>
                {popularTags.map((tag) => {
                  const isSelected =
                    keyword.trim().toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagClick(tag)}
                      style={{ fontFamily: FONT_STACK }}
                      className={`px-3 py-0.5 rounded-full text-[12px] transition-colors border border-transparent cursor-pointer ${isSelected
                        ? "bg-[#3B82F6] text-white font-medium"
                        : "bg-[#FCFCFA] text-[#333332] hover:bg-[#3B82F6]/15 hover:text-[#3B82F6]"
                        }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      <AlertsDrawer
        open={alertsOpen}
        notifications={msgNotifs}
        onClose={() => setAlertsOpen(false)}
        onNotifClick={handleNotifClick}
      />

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-60 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative z-10 w-64 max-w-[80vw] h-full bg-white border-l border-[#E5E5DF] flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
            style={{ fontFamily: FONT_STACK }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E5DF]">
                <span className="text-[13px] font-bold uppercase tracking-wider text-black">
                  Navigation
                </span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-[10px] border border-[#E5E5DF] bg-white hover:bg-[#FCFCFA] flex items-center justify-center text-[#333332] cursor-pointer"
                >
                  <IoCloseOutline size={18} />
                </button>
              </div>

              {!isJobsSection && (
                <div className="md:hidden h-9 px-3 rounded-[10px] border border-[#E5E5DF] focus-within:border-[#3B82F6] bg-white flex items-center gap-2">
                  <IoSearchOutline size={15} className="text-[#4A4A48] shrink-0" />
                  <input
                    type="text"
                    placeholder="Search roles..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setMobileMenuOpen(false);
                        handleSearch({}, true);
                      }
                    }}
                    style={{ fontFamily: FONT_STACK }}
                    className="w-full bg-transparent outline-none text-[13px] text-black placeholder:text-[#4A4A48]"
                  />
                </div>
              )}

              <nav className="space-y-1">
                {primaryNavLinks.map((item) => {
                  const active = isNavActive(item.href);
                  return (
                    <div key={item.href} className="space-y-1">
                      <Link
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`block px-3 py-2 rounded-lg text-[13.5px] transition-colors ${active
                          ? "bg-[#FCFCFA] font-semibold text-black"
                          : "text-[#333332] hover:bg-[#FCFCFA]"
                          }`}
                      >
                        {item.label}
                      </Link>
                      {item.dropdown && (
                        <div className="pl-3 space-y-1 border-l border-[#E5E5DF] ml-3">
                          {item.dropdown.map((sub) => (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              onClick={() => setMobileMenuOpen(false)}
                              className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-[12.5px] transition-colors ${isSubItemActive(sub.href)
                                ? "text-[#3B82F6] font-semibold bg-[#FCFCFA]"
                                : "text-[#4A4A48] hover:text-black hover:bg-[#FCFCFA]"
                                }`}
                            >
                              <span>{sub.label}</span>
                              {sub.href === "/dashboard/jobs/recommended" &&
                                newRecCount > 0 && (
                                  <span className="min-w-4 h-4 px-1 rounded-full bg-[#3B82F6] text-white text-[10px] font-medium flex items-center justify-center">
                                    {newRecCount > 9 ? "9+" : newRecCount}
                                  </span>
                                )}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="pt-3 border-t border-[#E5E5DF]">
              <Link
                href="/employer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-[10px] bg-[#3B82F6] hover:bg-[#000000] text-[13px] font-normal text-white transition-colors"
              >
                <IoBriefcaseOutline size={14} />
                <span>For Employers</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      <HelpPanel
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        role="applicant"
      />
    </>
  );
}

export default function DashNavbar() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-50 w-full h-14 bg-white border-b border-[#E5E5DF]" />
      }
    >
      <DashNavbarInner />
    </Suspense>
  );
}