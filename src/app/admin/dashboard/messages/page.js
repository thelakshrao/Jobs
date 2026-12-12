"use client";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Inbox,
  MessageCircleHeart,
  Video,
  Mail,
  Reply,
  CheckCircle2,
  RotateCcw,
  Loader2,
  X,
  Send,
  Pencil,
  Star,
  Clock,
  Calendar,
  ExternalLink,
  Copy,
  Check,
  Filter,
  Sparkles,
  UserCheck,
  Briefcase,
} from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  listenToHelpMessages,
  markHelpMessageStatus,
  replyToHelpMessage,
} from "@/lib/Helpqueries";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";

const BRAND_BLUE = "#3B82F6";

function cls(...args) {
  return args.filter(Boolean).join(" ");
}

function formatDate(ts) {
  if (!ts) return "";
  const date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(ts) {
  if (!ts) return "";
  const date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getInitials(name) {
  if (!name) return "JA";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function StarRow({ rating = 0, size = 14 }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          className={
            n <= rounded
              ? "fill-amber-400 text-amber-400"
              : "fill-black/5 text-black/15"
          }
        />
      ))}
    </div>
  );
}

function StatusPill({ status }) {
  const resolved = status === "resolved";
  return (
    <span
      className={cls(
        "inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full border shrink-0",
        resolved
          ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
          : "bg-amber-50 text-amber-700 border-amber-200/80",
      )}
    >
      <span
        className={cls(
          "w-1.5 h-1.5 rounded-full",
          resolved ? "bg-emerald-500" : "bg-amber-500",
        )}
      />
      {resolved ? "Resolved" : "Open"}
    </span>
  );
}

function RoleBadge({ role }) {
  const isEmployer = (role || "").toLowerCase().includes("employer");
  return (
    <span
      className="inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2 py-0.5 rounded-md"
      style={{
        backgroundColor: isEmployer ? "#000000" : "#3B82F61A",
        color: isEmployer ? "#FCFCFA" : BRAND_BLUE,
      }}
    >
      {isEmployer ? <Briefcase size={10} /> : <UserCheck size={10} />}
      {role || "Applicant"}
    </span>
  );
}

function ReplyModal({ item, onClose, onSent }) {
  const isMeet = item?.type === "meet";
  const [text, setText] = useState(item?.reply || "");
  const [meetLink, setMeetLink] = useState(item?.meetLink || "");
  const [meetSchedule, setMeetSchedule] = useState(
    item?.scheduledSlot || item?.preferredSlot || "",
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setText(item?.reply || "");
    setMeetLink(item?.meetLink || "");
    setMeetSchedule(item?.scheduledSlot || item?.preferredSlot || "");
    setError("");
  }, [item]);

  if (!item) return null;

  const handleSend = async () => {
    if (isMeet && !meetLink.trim() && !text.trim()) {
      setError("Please enter a Google Meet link or a message.");
      return;
    }
    if (!isMeet && !text.trim()) {
      setError("Please write a reply.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const admin = auth.currentUser;
      const finalReply = isMeet
        ? [
          meetLink.trim() ? `Google Meet Link: ${meetLink.trim()}` : "",
          meetSchedule.trim() ? `Scheduled Time: ${meetSchedule.trim()}` : "",
          text.trim(),
        ]
          .filter(Boolean)
          .join("\n")
        : text.trim();

      await replyToHelpMessage(
        item.id,
        finalReply,
        admin?.displayName || "Jobs Abroad Support",
        isMeet
          ? {
            meetLink: meetLink.trim(),
            scheduledSlot: meetSchedule.trim(),
          }
          : undefined,
      );
      onSent?.();
      onClose();
    } catch (err) {
      console.error(err);
      setError("Failed to send reply. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-10001 flex items-center justify-center px-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
      />
      <div className="relative bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-lg max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 bg-[#FCFCFA]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-extrabold text-[#000000] truncate">
                {isMeet
                  ? `Send Meet Link to ${item.displayName}`
                  : `Reply to ${item.displayName}`}
              </p>
              <RoleBadge role={item.role} />
            </div>
            <p className="text-xs font-medium text-black/50 truncate mt-0.5">
              {item.email || item.subject}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-xl hover:bg-black/5 transition-colors cursor-pointer"
          >
            <X size={16} className="text-black/60" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <p className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5">
              {isMeet ? "Session Request Details" : "Their Message"}
            </p>
            <div className="bg-[#FCFCFA] border border-black/10 rounded-2xl px-4 py-3 space-y-1.5">
              {item.subject && (
                <p className="text-xs font-extrabold text-[#000000]">
                  {item.subject}
                </p>
              )}
              {Number(item.rating) > 0 && (
                <div className="flex items-center gap-2">
                  <StarRow rating={item.rating} size={13} />
                  <span className="text-xs font-bold text-black/60">
                    {item.rating} / 5
                  </span>
                </div>
              )}
              {isMeet && (item.preferredDate || item.preferredSlot) && (
                <p className="text-xs font-semibold text-[#3B82F6]">
                  Preferred:{" "}
                  {[item.preferredDate, item.preferredSlot]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              <p className="text-sm text-black/75 whitespace-pre-line leading-relaxed">
                {item.message}
              </p>
            </div>
          </div>

          {isMeet && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10.5px] font-extrabold text-black/50 uppercase tracking-wider mb-1.5">
                  Google Meet URL
                </label>
                <input
                  type="url"
                  value={meetLink}
                  onChange={(e) => setMeetLink(e.target.value)}
                  placeholder="https://meet.google.com/xxx-xxxx-xxx"
                  className="w-full px-3.5 py-2.5 text-sm text-[#000000] bg-white border border-black/15 rounded-xl placeholder:text-black/35 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-extrabold text-black/50 uppercase tracking-wider mb-1.5">
                  Confirmed Date &amp; Time
                </label>
                <input
                  type="text"
                  value={meetSchedule}
                  onChange={(e) => setMeetSchedule(e.target.value)}
                  placeholder="e.g. Tomorrow, 4:00 PM IST"
                  className="w-full px-3.5 py-2.5 text-sm text-[#000000] bg-white border border-black/15 rounded-xl placeholder:text-black/35 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10.5px] font-extrabold text-black/50 uppercase tracking-wider mb-1.5">
              {isMeet ? "Instructions / Note to User" : "Your Reply"}
            </label>
            <textarea
              rows={4}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                isMeet
                  ? "Add joining instructions or preparation notes..."
                  : "Write a clear, helpful response..."
              }
              className="w-full px-4 py-3 text-sm text-[#000000] bg-white border border-black/15 rounded-2xl resize-none placeholder:text-black/35 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 transition-all"
            />
          </div>

          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

          <button
            onClick={handleSend}
            disabled={sending}
            className="w-full flex items-center justify-center gap-2 py-3 text-sm font-extrabold text-[#FCFCFA] bg-[#000000] hover:bg-black/85 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            {sending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
            {sending
              ? "Sending…"
              : isMeet
                ? "Send Meet Link & Notify"
                : "Send Reply"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function MessageCard({ item, onOpenReply }) {
  const [expanded, setExpanded] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const isMeet = item.type === "meet";
  const hasRating = Number(item.rating) > 0;

  const toggleStatus = async () => {
    setUpdating(true);
    try {
      await markHelpMessageStatus(
        item.id,
        item.status === "resolved" ? "open" : "resolved",
      );
    } finally {
      setUpdating(false);
    }
  };

  const copyEmail = () => {
    if (!item.email) return;
    navigator.clipboard?.writeText(item.email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <article className="bg-white border border-black/12 rounded-2xl p-5 hover:border-[#3B82F6]/50 transition-all">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#000000] text-[#FCFCFA] flex items-center justify-center text-xs font-extrabold shrink-0">
            {getInitials(item.displayName)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-extrabold text-[#000000] truncate">
                {item.displayName}
              </p>
              <RoleBadge role={item.role} />
              {isMeet && item.paymentAmount && (
                <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  Paid {item.currency || "₹"}
                  {item.paymentAmount}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-medium text-black/50 mt-0.5">
              <span className="inline-flex items-center gap-1">
                <Calendar size={11} />
                {formatDate(item.createdAt)}
                {formatTime(item.createdAt)
                  ? ` · ${formatTime(item.createdAt)}`
                  : ""}
              </span>
              {item.email && (
                <button
                  type="button"
                  onClick={copyEmail}
                  className="inline-flex items-center gap-1 hover:text-[#3B82F6] transition-colors cursor-pointer"
                  title="Copy email"
                >
                  <Mail size={11} />
                  <span>{item.email}</span>
                  {copiedEmail ? (
                    <Check size={11} className="text-emerald-600" />
                  ) : (
                    <Copy size={10} className="opacity-60" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasRating && (
            <div className="flex items-center gap-1.5 bg-[#FCFCFA] border border-black/10 px-2.5 py-1 rounded-full">
              <StarRow rating={item.rating} size={12} />
              <span className="text-[11px] font-extrabold text-[#000000]">
                {Number(item.rating).toFixed(1)}
              </span>
            </div>
          )}
          <StatusPill status={item.status} />
        </div>
      </div>

      {item.subject && (
        <p className="text-[13.5px] font-extrabold text-[#000000] mt-3.5">
          {item.subject}
        </p>
      )}

      {isMeet && (item.preferredDate || item.preferredSlot || item.topic) && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {item.topic && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-black/10 text-black/75">
              Topic: {item.topic}
            </span>
          )}
          {(item.preferredDate || item.preferredSlot) && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg"
              style={{ backgroundColor: "#3B82F614", color: BRAND_BLUE }}
            >
              <Clock size={11} />
              {[item.preferredDate, item.preferredSlot]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </div>
      )}

      <p
        className={cls(
          "text-[13.5px] text-black/75 leading-relaxed whitespace-pre-line mt-2",
          !expanded && "line-clamp-3",
        )}
      >
        {item.message}
      </p>
      {item.message?.length > 180 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-extrabold mt-1.5 hover:underline cursor-pointer"
          style={{ color: BRAND_BLUE }}
        >
          {expanded ? "Show less" : "Read full message"}
        </button>
      )}

      {item.reply && (
        <div
          className="mt-3.5 rounded-2xl px-4 py-3 border"
          style={{
            backgroundColor: "#3B82F60D",
            borderColor: "#3B82F633",
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <p
              className="text-[10.5px] font-extrabold uppercase tracking-wider"
              style={{ color: BRAND_BLUE }}
            >
              Response · {item.repliedBy || "Jobs Abroad Support"}
            </p>
            {item.meetLink && (
              <a
                href={item.meetLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-extrabold underline"
                style={{ color: BRAND_BLUE }}
              >
                Open Meet <ExternalLink size={11} />
              </a>
            )}
          </div>
          <p className="text-[13px] text-[#000000] whitespace-pre-line leading-relaxed">
            {item.reply}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3.5 border-t border-black/8">
        <button
          onClick={toggleStatus}
          disabled={updating}
          className={cls(
            "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-colors cursor-pointer disabled:opacity-50",
            item.status === "resolved"
              ? "text-black/70 bg-white border-black/15 hover:bg-[#FCFCFA]"
              : "text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100",
          )}
        >
          {updating ? (
            <Loader2 size={12} className="animate-spin" />
          ) : item.status === "resolved" ? (
            <RotateCcw size={12} />
          ) : (
            <CheckCircle2 size={12} />
          )}
          {item.status === "resolved" ? "Reopen" : "Mark Resolved"}
        </button>

        <button
          onClick={() => onOpenReply(item)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold rounded-xl bg-[#000000] text-[#FCFCFA] hover:bg-black/85 transition-colors cursor-pointer"
        >
          {isMeet ? (
            <Video size={12} />
          ) : item.reply ? (
            <Pencil size={12} />
          ) : (
            <Reply size={12} />
          )}
          {isMeet
            ? item.meetLink
              ? "Update Meet Link"
              : "Send Meet Link"
            : item.reply
              ? "Edit Response"
              : "Response"}
        </button>
      </div>
    </article>
  );
}

export default function AdminHelpInbox() {
  const [tab, setTab] = useState("query");
  const [items, setItems] = useState([]);
  const [resolvedNames, setResolvedNames] = useState({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("recent");
  const [search, setSearch] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(getStoredSidebarCollapsed());
    const handler = () => setCollapsed(getStoredSidebarCollapsed());
    window.addEventListener(TOGGLE_EVENT, handler);
    return () => window.removeEventListener(TOGGLE_EVENT, handler);
  }, []);

  useEffect(() => {
    const unsub = listenToHelpMessages(tab, setItems);
    return () => unsub();
  }, [tab]);

  useEffect(() => {
    const missing = items.filter((i) => {
      const uid = i.uid || i.userId;
      const raw = (i.name || "").trim().toLowerCase();
      return (!raw || raw === "someone") && uid && !resolvedNames[uid];
    });
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      const updates = {};
      await Promise.all(
        missing.map(async (item) => {
          const uid = item.uid || item.userId;
          const isEmployer = (item.role || "")
            .toLowerCase()
            .includes("employer");
          const collectionsToTry = isEmployer
            ? ["employers", "users"]
            : ["users", "employers"];

          for (const col of collectionsToTry) {
            try {
              const snap = await getDoc(doc(db, col, uid));
              if (snap.exists()) {
                const d = snap.data();
                const fullName =
                  `${d.firstName || ""} ${d.lastName || ""}`.trim() ||
                  d.name ||
                  d.company ||
                  "";
                if (fullName) {
                  updates[uid] = fullName;
                  break;
                }
              }
            } catch { }
          }
        }),
      );

      if (!cancelled && Object.keys(updates).length > 0) {
        setResolvedNames((prev) => ({ ...prev, ...updates }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [items, resolvedNames]);

  const enrichedItems = useMemo(() => {
    return items.map((item) => {
      const raw = (item.name || "").trim();
      const uid = item.uid || item.userId;
      const displayName =
        raw && raw.toLowerCase() !== "someone"
          ? raw
          : (uid && resolvedNames[uid]) ||
          (item.email ? item.email.split("@")[0] : "User");
      return { ...item, displayName };
    });
  }, [items, resolvedNames]);

  const metrics = useMemo(() => {
    const total = enrichedItems.length;
    const open = enrichedItems.filter((i) => i.status !== "resolved").length;
    const resolved = enrichedItems.filter(
      (i) => i.status === "resolved",
    ).length;
    const rated = enrichedItems.filter((i) => Number(i.rating) > 0);
    const avgRating = rated.length
      ? (
        rated.reduce((sum, i) => sum + Number(i.rating || 0), 0) /
        rated.length
      ).toFixed(1)
      : "—";
    const fiveStarPct = rated.length
      ? Math.round(
        (rated.filter((i) => Math.round(Number(i.rating)) === 5).length /
          rated.length) *
        100,
      )
      : 0;

    const breakdown = [5, 4, 3, 2, 1].map((star) => {
      const count = rated.filter(
        (i) => Math.round(Number(i.rating)) === star,
      ).length;
      const pct = rated.length ? Math.round((count / rated.length) * 100) : 0;
      return { star, count, pct };
    });

    return {
      total,
      open,
      resolved,
      avgRating,
      fiveStarPct,
      ratedCount: rated.length,
      breakdown,
    };
  }, [enrichedItems]);

  const filtered = useMemo(() => {
    const list = enrichedItems.filter((i) => {
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      if (
        roleFilter !== "all" &&
        !(i.role || "").toLowerCase().includes(roleFilter)
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          i.subject?.toLowerCase().includes(q) ||
          i.message?.toLowerCase().includes(q) ||
          i.displayName?.toLowerCase().includes(q) ||
          i.email?.toLowerCase().includes(q) ||
          i.role?.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortOrder === "highest" && tab === "feedback") {
      return [...list].sort(
        (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0),
      );
    }
    return list;
  }, [enrichedItems, statusFilter, roleFilter, sortOrder, search, tab]);

  const tabs = [
    { key: "query", label: "Queries", icon: Inbox },
    { key: "feedback", label: "Feedback & Reviews", icon: MessageCircleHeart },
    { key: "meet", label: "Google Meet Requests", icon: Video },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />

      <main
        className={cls(
          "pt-14 md:pt-0 transition-all duration-200",
          collapsed ? "md:ml-20" : "md:ml-60",
        )}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight">
                  Support &amp; User Messages
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                >
                  <Sparkles size={11} />
                  Help Desk
                </span>
              </div>
              <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
                Manage applicant &amp; employer queries, ratings, and 1-on-1
                Google Meet bookings.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-black/12 self-start">
              {tabs.map(({ key, label, icon: Icon }) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      setTab(key);
                      setStatusFilter("all");
                      setSortOrder("recent");
                    }}
                    className={cls(
                      "flex items-center gap-2 px-3.5 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer",
                      active
                        ? "bg-[#000000] text-[#FCFCFA] shadow-xs"
                        : "text-black/60 hover:text-[#000000] hover:bg-[#FCFCFA]",
                    )}
                  >
                    <Icon
                      size={14}
                      style={{ color: active ? BRAND_BLUE : undefined }}
                    />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5">
              <p className="text-xs font-bold text-black/55">
                {tab === "feedback"
                  ? "Average Rating"
                  : tab === "meet"
                    ? "Total Meet Requests"
                    : "Total Queries"}
              </p>
              <div className="flex items-center gap-2.5 mt-2">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums">
                  {tab === "feedback" ? metrics.avgRating : metrics.total}
                </p>
                {tab === "feedback" && metrics.ratedCount > 0 && (
                  <StarRow rating={metrics.avgRating} size={15} />
                )}
              </div>
              <p className="text-[11px] font-medium text-black/45 mt-1">
                {tab === "feedback"
                  ? `Based on ${metrics.ratedCount} rated reviews`
                  : "All-time submissions"}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5">
              <p className="text-xs font-bold text-black/55">
                {tab === "meet" ? "Pending Meet Links" : "Open & Unanswered"}
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-2">
                {metrics.open}
              </p>
              <p className="text-[11px] font-semibold text-amber-600 mt-1">
                Needs team action
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5">
              <p className="text-xs font-bold text-black/55">
                {tab === "feedback" ? "5-Star Reviews" : "Resolved"}
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-2">
                {tab === "feedback"
                  ? `${metrics.fiveStarPct}%`
                  : metrics.resolved}
              </p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                {tab === "feedback" ? "Top satisfaction" : "Completed & closed"}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-black/12 p-4 sm:p-5">
              <p className="text-xs font-bold text-black/55">Response Rate</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#000000] tabular-nums mt-2">
                {metrics.total
                  ? `${Math.round(
                    (enrichedItems.filter((i) => i.reply).length /
                      metrics.total) *
                    100,
                  )}%`
                  : "0%"}
              </p>
              <p
                className="text-[11px] font-semibold mt-1"
                style={{ color: BRAND_BLUE }}
              >
                Direct support replies
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
              {tab === "feedback" && (
                <div className="bg-white rounded-2xl border border-black/12 p-5">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-black/55 mb-3.5">
                    Ratings Breakdown
                  </h2>
                  <div className="space-y-2.5">
                    {metrics.breakdown.map(({ star, count, pct }) => (
                      <div key={star} className="flex items-center gap-2.5">
                        <span className="text-xs font-extrabold text-[#000000] w-7 flex items-center gap-0.5">
                          {star}
                          <Star
                            size={11}
                            className="fill-amber-400 text-amber-400"
                          />
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-black/8 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: BRAND_BLUE,
                            }}
                          />
                        </div>
                        <span className="text-xs font-bold text-black/50 w-7 text-right tabular-nums">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-black/12 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Filter size={13} style={{ color: BRAND_BLUE }} />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-black/55">
                    Filter Messages
                  </h2>
                </div>

                <div>
                  <p className="text-[11px] font-bold text-black/45 mb-2">
                    Status
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "all", label: `All (${metrics.total})` },
                      { key: "open", label: `Open (${metrics.open})` },
                      {
                        key: "resolved",
                        label: `Resolved (${metrics.resolved})`,
                      },
                    ].map((f) => (
                      <button
                        key={f.key}
                        onClick={() => setStatusFilter(f.key)}
                        className={cls(
                          "px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer",
                          statusFilter === f.key
                            ? "bg-[#000000] text-[#FCFCFA] border-[#000000]"
                            : "bg-[#FCFCFA] text-black/65 border-black/10 hover:border-black/25",
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold text-black/45 mb-2">
                    Submitted By
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "all", label: "Everyone" },
                      { key: "applicant", label: "Applicants" },
                      { key: "employer", label: "Employers" },
                    ].map((r) => (
                      <button
                        key={r.key}
                        onClick={() => setRoleFilter(r.key)}
                        className={cls(
                          "px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer",
                          roleFilter === r.key
                            ? "bg-[#3B82F6] text-white border-[#3B82F6]"
                            : "bg-[#FCFCFA] text-black/65 border-black/10 hover:border-black/25",
                        )}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </aside>

            <section className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40"
                  />
                  <input
                    type="text"
                    placeholder="Search by user, email, subject, or message..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-white border border-black/12 rounded-2xl text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                  />
                </div>

                {tab === "feedback" && (
                  <div className="flex gap-1.5 bg-white border border-black/12 rounded-2xl p-1 self-start">
                    {[
                      { key: "recent", label: "Recent Reviews" },
                      { key: "highest", label: "Highest Rated" },
                    ].map((s) => (
                      <button
                        key={s.key}
                        onClick={() => setSortOrder(s.key)}
                        className={cls(
                          "px-3 py-1.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer",
                          sortOrder === s.key
                            ? "bg-[#000000] text-[#FCFCFA]"
                            : "text-black/60 hover:text-[#000000]",
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-20 bg-white border border-dashed border-black/15 rounded-3xl">
                  <Mail size={28} className="text-black/25 mb-3" />
                  <p className="text-sm font-extrabold text-[#000000]">
                    No{" "}
                    {tab === "query"
                      ? "queries"
                      : tab === "feedback"
                        ? "feedback"
                        : "Google Meet requests"}{" "}
                    found
                  </p>
                  <p className="text-xs font-medium text-black/45 mt-1">
                    Submissions from applicants and employers will appear here
                    in real time.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filtered.map((item) => (
                    <MessageCard
                      key={item.id}
                      item={item}
                      onOpenReply={setReplyTarget}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <ReplyModal
        item={replyTarget}
        onClose={() => setReplyTarget(null)}
        onSent={() => setReplyTarget(null)}
      />
    </div>
  );
}