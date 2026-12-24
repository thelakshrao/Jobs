"use client";
import { Suspense, useState, useEffect, useRef, useMemo } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import EmployerSidebar, { useSidebarPad } from "@/employerComponets/EmployerSidebar";
import DashboardNavbar from "@/employerComponets/DashboardNavbar";
import { listenToEmployerConversations, listenToMessages, getOrCreateConversation, markConversationRead } from "@/lib/messaging";
import { MessageSquare, Send, Search, X, ArrowLeft, Briefcase, Trash2, MoreVertical, Star, UserPlus, CheckCircle2, Sparkles, Clock, Check, CheckCheck, AlertCircle } from "lucide-react";

const QUICK_REPLIES = [
  "Hi! We liked your profile and would love to connect.",
  "Are you available for a short interview call this week?",
  "Could you share your expected salary and notice period?",
];

const asText = (v) => (v == null ? "" : typeof v === "string" || typeof v === "number" ? String(v) : Array.isArray(v) ? v.map(asText).filter(Boolean).join(", ") : v.text || v.label || v.name || v.title || v.value || v.summary || v.description || "");
const norm = (s) => asText(s).toLowerCase().replace(/\s+/g, " ").trim();
const toMs = (ts) => (!ts ? 0 : ts.toMillis ? ts.toMillis() : new Date(ts).getTime() || 0);
const matchesQuery = (q, fields) => {
  const tokens = norm(q).split(" ").filter(Boolean);
  if (!tokens.length) return true;
  const hay = fields.map(norm).join(" | ");
  const flat = hay.replace(/\s/g, "");
  return tokens.every((t) => hay.includes(t) || flat.includes(t));
};
const timeAgo = (ts) => {
  const t = toMs(ts);
  if (!t) return "";
  const d = Math.floor((Date.now() - t) / 1000);
  return d < 60 ? "just now" : d < 3600 ? `${Math.floor(d / 60)}m ago` : d < 86400 ? `${Math.floor(d / 3600)}h ago` : `${Math.floor(d / 86400)}d ago`;
};
const formatTime = (ts) => (toMs(ts) ? new Date(toMs(ts)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const COLORS = [
  { bg: "bg-blue-50", text: "text-[#3B82F6]" },
  { bg: "bg-violet-50", text: "text-violet-600" },
  { bg: "bg-emerald-50", text: "text-emerald-600" },
  { bg: "bg-amber-50", text: "text-amber-600" },
  { bg: "bg-neutral-900", text: "text-white" },
];
const colorOf = (uid) => (uid ? COLORS[uid.charCodeAt(0) % COLORS.length] : COLORS[4]);

const Spinner = () => <div className="flex justify-center py-12"><div className="w-5 h-5 rounded-full border-2 border-neutral-200 border-t-[#3B82F6] animate-spin" /></div>;

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FCFCFA] border border-[#ECECE7] focus-within:bg-white focus-within:border-[#3B82F6]">
      <Search size={13} className="text-neutral-400 shrink-0" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="flex-1 bg-transparent text-xs font-medium text-black outline-none placeholder:text-neutral-400" />
      {value && <button onClick={() => onChange("")} className="text-neutral-400 hover:text-black"><X size={13} /></button>}
    </div>
  );
}

function Avatar({ name, photoURL, uid, size = 40 }) {
  const [err, setErr] = useState(false);
  const safe = asText(name);
  const initials = safe ? safe.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : uid ? uid[0].toUpperCase() : "U";
  const c = colorOf(uid);
  const px = `${size}px`;
  return photoURL && !err ? (
    <img src={photoURL} alt={safe || "user"} onError={() => setErr(true)} className="rounded-xl object-cover border border-[#ECECE7] shrink-0" style={{ width: px, height: px }} />
  ) : (
    <div className={`rounded-xl flex items-center justify-center font-black shrink-0 border border-[#ECECE7] ${c.bg} ${c.text}`} style={{ width: px, height: px, fontSize: Math.round(size * 0.35) }}>{initials}</div>
  );
}

export default function EmployerMessagesPage() {
  return <Suspense fallback={null}><EmployerMessages /></Suspense>;
}

function EmployerMessages() {
  const router = useRouter();
  const pathname = usePathname();
  const convParam = useSearchParams().get("conv");
  const pad = useSidebarPad();

  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserData, setCurrentUserData] = useState(null);
  const [otherUserData, setOtherUserData] = useState({});
  const [convSearch, setConvSearch] = useState("");
  const [rightSearch, setRightSearch] = useState("");
  const [mobileTab, setMobileTab] = useState("chats");
  const [loading, setLoading] = useState(true);
  const [allApplicants, setAllApplicants] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [mobileSheet, setMobileSheet] = useState(null);
  const [tabVisible, setTabVisible] = useState(false);

  const bottomRef = useRef(null);
  const desktopMessagesRef = useRef(null);
  const mobileMessagesRef = useRef(null);
  const textareaRef = useRef(null);
  const fetchedUids = useRef(new Set());
  const isInitialScroll = useRef(true);

  const getOtherUid = (conv) => {
    if (!conv) return null;
    if (conv._candidateUid) return conv._candidateUid;
    const app = Object.entries(conv.participantRoles || {}).find(([, r]) => r === "applicant");
    return app ? app[0] : conv.participants?.find((p) => p !== currentUser?.uid) || conv.participants?.[0] || null;
  };

  const clearUnread = (convId) => {
    if (!currentUser) return;
    markConversationRead(convId, currentUser.uid).catch(() => { });
    api("/api/messages", { method: "PATCH", body: JSON.stringify({ conversationId: convId, readerSide: "employer" }) }).catch(() => { });
    setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: { ...(c.unreadCount || {}), [currentUser.uid]: 0 } } : c)));
  };

  useEffect(() => {
    const sync = () => setTabVisible(!document.hidden && document.hasFocus());
    sync();
    ["visibilitychange", "focus", "blur"].forEach((ev) => (ev === "visibilitychange" ? document : window).addEventListener(ev, sync));
    return () => ["visibilitychange", "focus", "blur"].forEach((ev) => (ev === "visibilitychange" ? document : window).removeEventListener(ev, sync));
  }, []);

  useEffect(() => {
    return auth.onAuthStateChanged(async (user) => {
      setCurrentUser(user);
      if (!user) return;
      setLoadingApplicants(true);
      try {
        const res = await api("/api/employer/messages/bootstrap");
        if (res?.employer) {
          const d = res.employer;
          setCurrentUserData({
            name: `${asText(d.first_name || d.firstName)} ${asText(d.last_name || d.lastName)}`.trim() || asText(d.name),
            photoURL: asText(d.logo_url || d.logoURL || d.photoURL || user.photoURL),
            company: asText(d.company),
            companyId: d.company_id || d.companyId || user.uid,
          });
        }
        const applicants = res?.applicants || [];
        setAllApplicants(applicants);
        setOtherUserData((prev) => {
          const next = { ...prev };
          applicants.forEach((a) => { next[a.uid] = { name: a.name, photoURL: a.photoURL, slug: a.slug, headline: a.headline, ...(next[a.uid] || {}) }; });
          return next;
        });
      } catch (e) { console.error(e); } finally { setLoadingApplicants(false); }
    });
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const companyId = currentUserData?.companyId || currentUser.uid;
    return listenToEmployerConversations(currentUser.uid, companyId, async (convs) => {
      const mine = convs.filter((c) => c.participantRoles?.[currentUser.uid] === "employer" || !c.participantRoles || c.companyId === companyId);
      setConversations(mine);
      setLoading(false);
      const uids = mine.map(getOtherUid).filter((u) => u && !fetchedUids.current.has(u) && !otherUserData[u]);
      if (!uids.length) return;
      uids.forEach((u) => fetchedUids.current.add(u));
      try {
        const res = await api(`/api/employer/users?uids=${encodeURIComponent(uids.join(","))}`);
        if (res?.users) setOtherUserData((prev) => ({ ...prev, ...res.users }));
      } catch { }
    });
  }, [currentUser, currentUserData?.companyId]);

  useEffect(() => {
    isInitialScroll.current = true;
  }, [selectedConv?.id]);

  useEffect(() => {
    if (!selectedConv || !currentUser) return;
    return listenToMessages(selectedConv.id, (msgs) => {
      setMessages(msgs);
    });
  }, [selectedConv?.id, currentUser]);

  useEffect(() => {
    if (!messages.length) return;
    const behavior = isInitialScroll.current ? "auto" : "smooth";
    const scrollToBottom = () => {
      [desktopMessagesRef.current, mobileMessagesRef.current].forEach((el) => {
        if (el) el.scrollTo({ top: el.scrollHeight, behavior });
      });
    };
    const id = requestAnimationFrame(() => {
      scrollToBottom();
      setTimeout(scrollToBottom, 50);
    });
    isInitialScroll.current = false;
    return () => cancelAnimationFrame(id);
  }, [messages.length, selectedConv?.id]);

  const selectedUnread = conversations.find((c) => c.id === selectedConv?.id)?.unreadCount?.[currentUser?.uid] || 0;
  useEffect(() => {
    if (!selectedConv || !tabVisible) return;
    if (selectedUnread > 0 || messages.some((m) => m.senderSide === "applicant" && !m.read)) {
      clearUnread(selectedConv.id);
    }
  }, [selectedConv?.id, selectedUnread, messages, tabVisible]);

  useEffect(() => {
    if (!convParam) return;
    const conv = conversations.find((c) => c.id === convParam);
    if (!conv) return;
    setSelectedConv(conv);
    router.replace(pathname);
  }, [convParam, conversations]);

  const handleQuickReply = (qr) => {
    setInputText(qr);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.style.height = "38px";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 108) + "px";
      textareaRef.current.focus();
    });
  };

  const sendOptimistic = async (text, tempId) => {
    try {
      const res = await api("/api/messages", { method: "POST", body: JSON.stringify({ conversationId: selectedConv.id, text, senderSide: "employer" }) });
      if (!res?.ok) throw new Error("Send failed");
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...res.message, status: "sent" } : m)));
      setConversations((prev) => prev.map((c) => (c.id === selectedConv.id ? { ...c, lastMessage: text, lastMessageAt: new Date() } : c)));
    } catch (e) {
      console.error(e);
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m)));
    }
  };

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !selectedConv) return;
    const tempId = `temp-${Date.now()}`;
    setInputText("");
    if (textareaRef.current) textareaRef.current.style.height = "38px";
    setMessages((prev) => [...prev, { id: tempId, conversationId: selectedConv.id, senderId: currentUser?.uid, senderSide: "employer", text, read: false, status: "sending", createdAt: new Date().toISOString() }]);
    requestAnimationFrame(() => {
      [desktopMessagesRef.current, mobileMessagesRef.current].forEach((el) => {
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      });
    });
    await sendOptimistic(text, tempId);
  };

  const handleRetry = (msg) => {
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m)));
    sendOptimistic(msg.text, msg.id);
  };

  const startConversation = async (applicant) => {
    if (!currentUser || !applicant?.uid || applicant.uid === currentUser.uid) return;
    try {
      const companyId = currentUserData?.companyId || currentUser.uid;
      const convId = await getOrCreateConversation(currentUser.uid, "employer", applicant.uid, "applicant", { companyId, companyName: currentUserData?.company || "" });
      setOtherUserData((prev) => ({ ...prev, [applicant.uid]: { name: applicant.name, slug: applicant.slug, photoURL: applicant.photoURL, headline: applicant.headline } }));
      const existing = conversations.find((c) => c.id === convId);
      const conv = existing ? { ...existing, _candidateUid: applicant.uid } : { id: convId, _candidateUid: applicant.uid, participants: [currentUser.uid, applicant.uid], participantRoles: { [currentUser.uid]: "employer", [applicant.uid]: "applicant" }, unreadCount: {}, lastMessage: "", lastMessageAt: new Date() };
      setSelectedConv(conv);
      setConversations((prev) => (prev.some((c) => c.id === convId) ? prev : [conv, ...prev]));
      setConvSearch("");
    } catch (e) { console.error(e); }
  };

  const handleDeleteConv = async (convId) => {
    try {
      await api(`/api/conversations/${encodeURIComponent(convId)}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (selectedConv?.id === convId) { setSelectedConv(null); setMessages([]); }
    } catch (e) { console.error(e); }
    setDeleteTarget(null);
  };

  const openMenu = (conv) => (window.innerWidth < 768 ? setMobileSheet(conv) : setDeleteTarget(conv));

  const convByUid = useMemo(() => {
    const mine = new Set([currentUser?.uid, currentUserData?.companyId]);
    const map = new Map();
    conversations.forEach((c) => (c.participants || []).forEach((p) => {
      if (mine.has(p)) return;
      if (!map.get(p) || toMs(c.lastMessageAt) > toMs(map.get(p).lastMessageAt)) map.set(p, c);
    }));
    return map;
  }, [conversations, currentUser?.uid, currentUserData?.companyId]);

  const messagedUids = useMemo(() => {
    const s = new Set();
    convByUid.forEach((c, uid) => asText(c.lastMessage).trim() && s.add(uid));
    return s;
  }, [convByUid]);

  const searchPool = useMemo(() => {
    const known = new Set(allApplicants.map((a) => a.uid));
    const extra = [];
    convByUid.forEach((_, uid) => {
      if (known.has(uid)) return;
      const o = otherUserData[uid] || {};
      extra.push({ uid, name: o.name || "", aliases: o.name ? [o.name] : [], photoURL: o.photoURL || "", slug: o.slug || "", headline: o.headline || "", jobTitle: "", jobTitles: [], isShortlisted: false, latestMs: 0 });
    });
    return [...allApplicants, ...extra];
  }, [allApplicants, convByUid, otherUserData]);

  const visibleConversations = useMemo(() => {
    if (!convSearch.trim()) return conversations;
    return conversations.filter((conv) => {
      const uid = getOtherUid(conv);
      const o = otherUserData[uid] || {};
      const fb = allApplicants.find((a) => a.uid === uid) || {};
      return matchesQuery(convSearch, [o.name, fb.name, ...(fb.aliases || []), o.slug || fb.slug, uid, conv.lastMessage]);
    });
  }, [conversations, convSearch, otherUserData, allApplicants, currentUser?.uid]);

  const rightPanelCandidates = useMemo(() => {
    const byRecent = (a, b) => (b.latestMs || 0) - (a.latestMs || 0);
    return rightSearch.trim()
      ? searchPool.filter((a) => matchesQuery(rightSearch, [a.name, ...(a.aliases || []), a.slug, a.uid, a.jobTitle, ...(a.jobTitles || []), a.headline])).sort(byRecent)
      : allApplicants.filter((a) => a.isShortlisted).sort(byRecent);
  }, [searchPool, allApplicants, rightSearch]);

  const myName = currentUserData?.name || currentUser?.displayName || currentUser?.email?.split("@")[0] || "You";
  const otherUidForPanel = selectedConv ? getOtherUid(selectedConv) : null;
  const activeApplicantMeta = allApplicants.find((a) => a.uid === otherUidForPanel);
  const activeOtherProfile = { ...(activeApplicantMeta || {}), ...(otherUserData[otherUidForPanel] || {}) };
  const searching = !!rightSearch.trim();

  const LeftConversationsPanel = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 pt-4 pb-3 border-b border-[#ECECE7] shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={myName} photoURL={currentUserData?.photoURL} uid={currentUser?.uid} size={38} />
            <div className="min-w-0">
              <p className="text-xs font-black text-black truncate">{myName}</p>
              {currentUserData?.company && <p className="text-[11px] font-semibold text-neutral-500 truncate">{currentUserData.company}</p>}
            </div>
          </div>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#FCFCFA] border border-[#ECECE7] text-neutral-600">{conversations.length} Chats</span>
        </div>
        <SearchBox value={convSearch} onChange={setConvSearch} placeholder="Search chats by name or ID..." />
      </div>
      <div className="flex-1 overflow-y-auto">
        <p className="px-4 pt-3 pb-1.5 text-[10px] font-black text-neutral-400 uppercase tracking-widest">Inbox</p>
        {loading ? <Spinner /> : !visibleConversations.length ? (
          <div className="flex flex-col items-center justify-center py-12 px-5 text-center">
            <MessageSquare size={24} className="text-neutral-300 mb-2" />
            <p className="text-xs font-black text-black">{convSearch ? "No matching chats" : "No conversations yet"}</p>
            <p className="text-[11px] font-medium text-neutral-400 mt-1">{convSearch ? "Not in your chats. Search all applicants to start one." : "Pick a shortlisted candidate on the right to send the first message."}</p>
            {convSearch.trim() && <button type="button" onClick={() => { setRightSearch(convSearch); setConvSearch(""); setMobileTab("suggestions"); }} className="mt-3 text-[11px] font-black px-3 py-1.5 rounded-lg bg-[#3B82F6] text-white hover:bg-blue-600">Search in All Applicants →</button>}
          </div>
        ) : visibleConversations.map((conv) => {
          const otherUid = getOtherUid(conv);
          const other = { ...(allApplicants.find((a) => a.uid === otherUid) || {}), ...(otherUserData[otherUid] || {}) };
          const unread = conv.unreadCount?.[currentUser?.uid] || 0;
          return (
            <div key={conv.id} className="relative group">
              <button onClick={() => setSelectedConv(conv)} className={`w-full flex items-center gap-3 px-4 py-3 pr-10 text-left transition-colors border-b border-[#ECECE7]/60 border-l-2 ${selectedConv?.id === conv.id ? "bg-blue-50/50 border-l-[#3B82F6]" : "bg-white hover:bg-[#FCFCFA] border-l-transparent"}`}>
                <Avatar name={other.name} photoURL={other.photoURL} uid={otherUid} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className={`text-xs truncate ${unread > 0 ? "font-black text-black" : "font-bold text-neutral-800"}`}>{other.name || other.slug || "Applicant"}</span>
                    <span className="text-[10px] font-medium text-neutral-400 shrink-0 ml-2">{timeAgo(conv.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <p className={`text-[11px] truncate ${unread > 0 ? "text-black font-semibold" : "text-neutral-400 font-medium"}`}>{conv.lastMessage || "Draft conversation"}</p>
                    {unread > 0 && <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#3B82F6] text-white text-[10px] font-black flex items-center justify-center">{unread > 9 ? "9+" : unread}</span>}
                  </div>
                </div>
              </button>
              <button onClick={(e) => { e.stopPropagation(); openMenu(conv); }} className="absolute right-2 top-1/2 -translate-y-1/2 md:opacity-0 md:group-hover:opacity-100 opacity-100 w-7 h-7 flex items-center justify-center rounded-lg bg-[#FCFCFA] border border-[#ECECE7] hover:bg-neutral-100 text-neutral-500"><MoreVertical size={13} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const RightSuggestionsPanel = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 pt-4 pb-3 border-b border-[#ECECE7] shrink-0">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5">
            <Star size={13} className="text-[#3B82F6]" />
            <h2 className="text-xs font-black text-black uppercase tracking-wider">{searching ? "All Applicants" : "Shortlisted"}</h2>
          </div>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-[#3B82F6]">{rightPanelCandidates.length}</span>
        </div>
        <p className="text-[11px] font-medium text-neutral-400 mb-3">{searching ? "Matching name, ID, role or headline" : "Newest job first"}</p>
        <SearchBox value={rightSearch} onChange={setRightSearch} placeholder="Search any applicant by name or ID..." />
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loadingApplicants ? <Spinner /> : !rightPanelCandidates.length ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <CheckCircle2 size={24} className="text-emerald-400 mb-2" />
            <p className="text-xs font-black text-black">{searching ? "No applicants matched" : "No shortlisted candidates yet"}</p>
            <p className="text-[11px] font-medium text-neutral-400 mt-1">{searching ? "Try a different name, ID or role." : "Use the search bar above to find and message any applicant."}</p>
          </div>
        ) : rightPanelCandidates.map((cand) => {
          const alreadyMessaged = messagedUids.has(cand.uid);
          const conv = convByUid.get(cand.uid);
          const isMe = cand.uid === currentUser?.uid;
          return (
            <div key={cand.uid} className="p-3 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] hover:bg-white hover:border-neutral-300 transition-all">
              <div className="flex items-start gap-2.5">
                <Avatar name={cand.name} photoURL={cand.photoURL} uid={cand.uid} size={36} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-black text-black truncate">{cand.name || "Applicant"}</p>
                    {cand.isShortlisted && <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-blue-50 text-[#3B82F6] border border-blue-200 shrink-0">Shortlisted</span>}
                  </div>
                  {cand.jobTitle && <p className="text-[11px] font-semibold text-neutral-600 truncate flex items-center gap-1 mt-0.5"><Briefcase size={10} className="text-neutral-400 shrink-0" />{cand.jobTitles?.length > 1 ? cand.jobTitles.join(" · ") : cand.jobTitle}</p>}
                  {cand.headline && <p className="text-[10px] font-medium text-neutral-400 truncate mt-0.5">{cand.headline}</p>}
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-[#ECECE7] flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-neutral-400 truncate min-w-0">{alreadyMessaged ? `Last: ${asText(conv?.lastMessage)}` : "Not messaged yet"}</span>
                <button type="button" disabled={isMe} onClick={() => startConversation(cand)} className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg bg-[#3B82F6] text-white hover:bg-blue-600 transition-colors ${isMe ? "opacity-40 cursor-not-allowed" : ""}`}>
                  <UserPlus size={11} /> {isMe ? "You" : alreadyMessaged ? "Open Chat" : "Message"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderMessagesArea = (scrollRef) => (
    <>
      <div className="flex items-center gap-3 px-4 md:px-5 py-3.5 border-b border-[#ECECE7] shrink-0 bg-white">
        <button onClick={() => { setSelectedConv(null); setMessages([]); }} className="md:hidden w-8 h-8 flex items-center justify-center rounded-xl bg-[#FCFCFA] border border-[#ECECE7] text-black shrink-0"><ArrowLeft size={16} /></button>
        <Avatar name={activeOtherProfile.name} photoURL={activeOtherProfile.photoURL} uid={otherUidForPanel} size={38} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-black text-black leading-tight truncate">{activeOtherProfile.name || "Applicant"}</p>
            {activeApplicantMeta?.isShortlisted && <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-50 text-[#3B82F6] border border-blue-200">Shortlisted</span>}
          </div>
          <p className="text-[11px] font-medium text-neutral-400 truncate">{activeApplicantMeta?.jobTitle ? `Applied for ${activeApplicantMeta.jobTitle}` : activeOtherProfile.slug ? `@${activeOtherProfile.slug}` : "Candidate"}</p>
        </div>
        <button onClick={() => openMenu(selectedConv)} className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#FCFCFA] border border-[#ECECE7] hover:bg-neutral-100 text-neutral-600 shrink-0"><MoreVertical size={15} /></button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[#FCFCFA]" style={{ minHeight: 0 }}>
        <div className="flex flex-col gap-2.5 px-4 md:px-6 py-4">
          {!messages.length ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2 text-center">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#ECECE7] flex items-center justify-center"><MessageSquare size={22} className="text-[#3B82F6]" /></div>
              <p className="text-xs font-black text-black mt-1">Start the conversation</p>
              <p className="text-[11px] font-medium text-neutral-400 max-w-xs">Use a quick reply below or type your message to reach out directly.</p>
            </div>
          ) : messages.map((msg, i) => {
            const isMe = msg.senderSide ? msg.senderSide === "employer" : msg.senderId === currentUser?.uid;
            const prev = messages[i - 1];
            const prevIsMe = prev ? (prev.senderSide ? prev.senderSide === "employer" : prev.senderId === currentUser?.uid) : null;
            const first = prevIsMe !== isMe;
            return (
              <div key={msg.id} className={`flex gap-2 items-end ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                <div className="shrink-0" style={{ width: 26 }}>
                  {!isMe && first && <Avatar name={activeOtherProfile.name} photoURL={activeOtherProfile.photoURL} uid={otherUidForPanel} size={26} />}
                </div>
                <div className={`flex flex-col max-w-[82%] md:max-w-[68%] gap-0.5 ${isMe ? "items-end" : "items-start"}`}>
                  {first && <p className="text-[10px] font-bold text-neutral-400 px-1 mb-0.5">{isMe ? "You" : activeOtherProfile.name || "Applicant"} · {formatTime(msg.createdAt)}</p>}
                  <div className={`px-3.5 py-2.5 text-xs font-medium leading-relaxed ${isMe ? `bg-black text-white rounded-2xl rounded-br-xs ${msg.status === "sending" ? "opacity-75" : ""}` : "bg-white text-black border border-[#ECECE7] rounded-2xl rounded-bl-xs shadow-2xs"}`}>{msg.text}</div>
                  {isMe && (
                    <div className="flex items-center gap-1 px-1 text-[10px] font-bold">
                      {msg.status === "sending" ? <Clock size={11} className="text-neutral-400" />
                        : msg.status === "failed" ? <button type="button" onClick={() => handleRetry(msg)} className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"><AlertCircle size={11} /> Failed · Retry</button>
                          : msg.read ? <CheckCheck size={13} className="text-[#3B82F6]" /> : <Check size={12} className="text-neutral-400" />}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="px-4 py-3 border-t border-[#ECECE7] bg-white shrink-0 space-y-2">
        {!messages.length && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black text-neutral-400 uppercase tracking-wider shrink-0"><Sparkles size={11} className="text-[#3B82F6]" /> Quick:</span>
            {QUICK_REPLIES.map((qr) => (
              <button key={qr} type="button" onClick={() => handleQuickReply(qr)} className="text-[11px] font-bold px-2.5 py-1 rounded-full border border-[#ECECE7] bg-[#FCFCFA] text-neutral-700 hover:border-[#3B82F6] hover:text-black whitespace-nowrap">{qr}</button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <div className="flex-1 flex items-end rounded-xl px-3.5 py-2 border border-[#ECECE7] bg-[#FCFCFA] focus-within:bg-white focus-within:border-[#3B82F6]">
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => { setInputText(e.target.value); e.target.style.height = "38px"; e.target.style.height = Math.min(e.target.scrollHeight, 108) + "px"; }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="Write a message to candidate..."
              className="flex-1 bg-transparent text-xs font-medium text-black outline-none resize-none placeholder:text-neutral-400 font-[inherit]"
              style={{ height: 38, maxHeight: 108, paddingTop: 4 }}
            />
          </div>
          <button type="button" onClick={handleSend} disabled={!inputText.trim()} className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${inputText.trim() ? "bg-[#3B82F6] text-white hover:bg-blue-600" : "bg-[#FCFCFA] border border-[#ECECE7] text-neutral-400"}`}><Send size={15} /></button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <EmployerSidebar />
      <DashboardNavbar />
      <main className={`hidden md:flex flex-col ${pad} pt-14 h-screen overflow-hidden bg-[#FCFCFA]`}>
        <div className="px-4 sm:px-6 pt-5 pb-3 shrink-0">
          <h1 className="text-2xl font-black text-black tracking-tight">Messages</h1>
          <p className="text-xs font-medium text-neutral-500 mt-0.5">Chat with candidates, or search any applicant by name or ID to start a new chat.</p>
        </div>
        <div className="flex-1 px-4 sm:px-6 pb-5 min-h-0">
          <div className="h-full grid grid-cols-[290px_1fr_300px] rounded-2xl border border-[#ECECE7] bg-white overflow-hidden shadow-2xs">
            <div className="border-r border-[#ECECE7] overflow-hidden flex flex-col min-h-0">{LeftConversationsPanel}</div>
            <div className="flex flex-col min-w-0 overflow-hidden bg-[#FCFCFA]">
              {selectedConv ? <div className="flex flex-col h-full">{renderMessagesArea(desktopMessagesRef)}</div> : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#ECECE7] flex items-center justify-center shadow-2xs"><MessageSquare size={26} className="text-[#3B82F6]" /></div>
                  <div>
                    <p className="text-sm font-black text-black">Select a conversation or start a new one</p>
                    <p className="text-xs font-medium text-neutral-400 mt-1 max-w-sm">Shortlisted candidates are on the right, newest job first. Search to find anyone else.</p>
                  </div>
                </div>
              )}
            </div>
            <div className="border-l border-[#ECECE7] overflow-hidden flex flex-col min-h-0">{RightSuggestionsPanel}</div>
          </div>
        </div>
      </main>
      <div className="md:hidden flex flex-col bg-white" style={{ position: "fixed", top: "56px", left: 0, right: 0, bottom: "60px", overflow: "hidden" }}>
        {!selectedConv ? (
          <>
            <div className="px-4 pt-3 pb-2 bg-[#FCFCFA] border-b border-[#ECECE7] shrink-0">
              <h1 className="text-lg font-black text-black">Messages</h1>
              <div className="flex gap-1.5 mt-2">
                {[["chats", `Chats (${conversations.length})`, "bg-black"], ["suggestions", `Shortlisted (${rightPanelCandidates.length})`, "bg-[#3B82F6]"]].map(([key, label, active]) => (
                  <button key={key} onClick={() => setMobileTab(key)} className={`flex-1 py-1.5 rounded-xl text-xs font-black ${mobileTab === key ? `${active} text-white` : "bg-white border border-[#ECECE7] text-neutral-600"}`}>{label}</button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-hidden min-h-0">{mobileTab === "chats" ? LeftConversationsPanel : RightSuggestionsPanel}</div>
          </>
        ) : <div className="flex flex-col h-full">{renderMessagesArea(mobileMessagesRef)}</div>}
      </div>
      {mobileSheet && (
        <>
          <div className="fixed inset-0 bg-black/40 z-9998" onClick={() => setMobileSheet(null)} />
          <div className="fixed bottom-0 left-0 right-0 z-9999 bg-white rounded-t-2xl pb-8 pt-2 border-t border-[#ECECE7]">
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4" />
            <p className="text-xs font-black uppercase tracking-wider text-neutral-400 px-5 mb-2">Conversation</p>
            <button onClick={() => { setDeleteTarget(mobileSheet); setMobileSheet(null); }} className="w-full flex items-center gap-3 px-5 py-3.5 text-sm font-bold text-rose-600 hover:bg-rose-50 text-left"><Trash2 size={16} /> Delete conversation</button>
          </div>
        </>
      )}
      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-black/40 z-9998" onClick={() => setDeleteTarget(null)} />
          <div className="fixed z-9999 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl border border-[#ECECE7] shadow-2xl p-6 w-80">
            <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center mb-3 mx-auto"><Trash2 size={18} className="text-rose-500" /></div>
            <h3 className="text-sm font-black text-black text-center mb-1">Delete conversation?</h3>
            <p className="text-xs font-medium text-neutral-500 text-center mb-5">This permanently removes the message history for both sides.</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2 rounded-xl border border-[#ECECE7] text-xs font-bold text-neutral-700 hover:bg-[#FCFCFA]">Cancel</button>
              <button onClick={() => handleDeleteConv(deleteTarget.id)} className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700">Delete</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}