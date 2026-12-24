"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IoChatbubbleOutline, IoSendOutline, IoArrowBackOutline, IoMailOutline, IoArchiveOutline, IoWarningOutline, IoEllipsisVertical, IoTrashOutline, IoSearchOutline, IoCloseCircle, IoSparklesOutline, IoBriefcaseOutline, IoLocationOutline, IoCheckmarkCircle, IoArrowForwardOutline, IoTimeOutline, IoCheckmarkOutline, IoCheckmarkDoneOutline, IoAlertCircleOutline } from "react-icons/io5";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { listenToConversations, listenToMessages, markConversationRead } from "@/lib/messaging";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";

const FONT = { fontFamily: "Arial, Helvetica, sans-serif" };
const FOLDER_TABS = [["inbox", "Focused"], ["unread", "Unread"], ["archive", "Archive"], ["spam", "Spam"]];
const MOVES = [["inbox", "Inbox", IoMailOutline], ["archive", "Archive", IoArchiveOutline], ["spam", "Spam", IoWarningOutline]];
const QUICK_REPLIES = ["Thank you for reaching out!", "I'm interested in learning more.", "When works best for a quick call?", "I've updated my profile & resume."];
const EMPTY = { unread: "All caught up!", archive: "No archived chats", spam: "No spam messages" };
const BOX = "rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA]";
const ROUND_BTN = "flex items-center justify-center rounded-full border border-[#EFEFEA] cursor-pointer text-black shrink-0";
const PILL = "rounded-full text-[11px] font-bold uppercase tracking-wider text-center transition-colors";

const toDate = (ts) => { if (!ts) return null; const d = ts.toDate ? ts.toDate() : new Date(ts); return isNaN(d.getTime()) ? null : d; };
const dayLabel = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const timeAgo = (ts) => { const d = toDate(ts); if (!d) return ""; const s = Math.floor((Date.now() - d.getTime()) / 1000); return s < 60 ? "Just now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : dayLabel(d); };
const formatTime = (ts) => toDate(ts)?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) || "";
const formatDate = (ts) => (toDate(ts) ? dayLabel(toDate(ts)) : "");
const photoOf = (d) => d?.profilePicture || d?.profilePhoto || d?.photo || d?.photoURL || "";

function Avatar({ name, photoURL, uid, size = 44 }) {
  const [broken, setBroken] = useState(false);
  const initials = name ? name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : uid ? uid[0].toUpperCase() : "E";
  const box = { width: size, height: size };
  return photoURL && !broken ? (
    <img src={photoURL} alt={name || "User"} onError={() => setBroken(true)} className="rounded-full object-cover shrink-0 border border-[#EFEFEA] bg-white" style={box} />
  ) : (
    <div className="rounded-full flex items-center justify-center font-bold shrink-0 bg-black text-white" style={{ ...box, fontSize: size * 0.34 }}>{initials}</div>
  );
}

function ActionMenu({ folder, mobile, x, y, onMove, onDelete, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    if (mobile) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    ["mousedown", "touchstart"].forEach((t) => document.addEventListener(t, onDown));
    return () => ["mousedown", "touchstart"].forEach((t) => document.removeEventListener(t, onDown));
  }, [mobile, onClose]);

  const act = (fn) => () => { fn(); onClose(); };
  const item = `w-full flex items-center font-bold hover:bg-[#FCFCFA] border-none bg-transparent cursor-pointer text-left ${mobile ? "gap-3 px-5 py-3 text-[14px]" : "gap-2.5 px-4 py-2 text-[12.5px] transition-colors"}`;
  const size = mobile ? 17 : 14;
  const body = (
    <>
      {mobile && <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A4A48] px-5 mb-2">Move conversation</p>}
      {MOVES.filter(([id]) => id !== folder).map(([id, label, Icon]) => (
        <button key={id} type="button" onClick={act(() => onMove(id))} className={`${item} text-black`}><Icon size={size} className="text-[#4A4A48]" />Move to {label}</button>
      ))}
      <div className={`border-t border-[#EFEFEA] ${mobile ? "mx-5 my-2" : "my-1"}`} />
      <button type="button" onClick={act(onDelete)} className={`${item} text-red-600 hover:bg-red-50`}><IoTrashOutline size={size} />Delete chat</button>
    </>
  );

  return mobile ? (
    <>
      <div className="fixed inset-0 bg-black/40 z-9998" onClick={onClose} />
      <div className="fixed bottom-0 left-0 right-0 z-9999 bg-white rounded-t-3xl pb-8 pt-3 border-t border-[#EFEFEA]" style={FONT}>
        <div className="w-10 h-1 bg-[#D4D4CE] rounded-full mx-auto mb-4" />{body}
      </div>
    </>
  ) : (
    <div ref={ref} className="fixed z-9999 bg-white rounded-2xl border border-[#EFEFEA] py-1.5 min-w-44" style={{ top: y, left: x, boxShadow: "0 12px 32px rgba(0,0,0,0.12)", ...FONT }}>{body}</div>
  );
}

function RightProfileCard({ userData, currentUser, myName }) {
  const role = userData?.freelanceRole || userData?.about?.currentRole || userData?.title || (Array.isArray(userData?.lookingForRoles) && userData.lookingForRoles[0]) || "Job Seeker";
  const location = [userData?.city || userData?.location, userData?.state, userData?.country].filter(Boolean).join(", ");
  const skills = Array.isArray(userData?.skills) ? userData.skills.slice(0, 4) : [];
  return (
    <div className={`${BOX} overflow-hidden`} style={FONT}>
      <div className="h-16 bg-black relative overflow-hidden">
        <svg aria-hidden="true" viewBox="0 0 320 80" fill="none" className="absolute inset-0 w-full h-full object-cover">
          <path d="M -10 55 C 50 45, 110 15, 180 20 C 240 25, 275 55, 330 35" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="14" strokeLinecap="round" />
        </svg>
      </div>
      <div className="px-5 pb-5 -mt-8 relative z-10">
        <div className="flex items-end justify-between">
          <div className="p-1 rounded-full bg-[#FCFCFA]"><Avatar name={myName} photoURL={userData?.photoURL} uid={currentUser?.uid} size={58} /></div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[10px] font-bold text-black uppercase tracking-wider"><IoCheckmarkCircle size={12} className="text-[#3B82F6]" />Active Profile</span>
        </div>
        <div className="mt-2.5">
          <Link href="/dashboard/profile" className="text-[16px] font-bold text-black hover:text-[#3B82F6] transition-colors block truncate">{myName}</Link>
          <p className="text-[12px] font-bold text-[#3B82F6] mt-0.5 truncate">{role}</p>
          {location && <p className="text-[11.5px] text-[#4A4A48] mt-1 flex items-center gap-1 truncate"><IoLocationOutline size={12} className="shrink-0 text-black" />{location}</p>}
        </div>
        {skills.length > 0 && <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-[#EFEFEA]">{skills.map((s) => <span key={s} className="px-2.5 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[10.5px] font-bold text-black">{s}</span>)}</div>}
        <div className="mt-4 pt-3 border-t border-[#EFEFEA] flex items-center gap-2">
          <Link href="/dashboard/profile" className={`${PILL} flex-1 py-2 px-3 bg-black text-white border border-black hover:bg-white hover:text-black`}>View Profile</Link>
          <Link href="/dashboard/saved-jobs" className={`${PILL} py-2 px-3.5 bg-white text-black border border-[#EFEFEA] hover:border-black`}>My Jobs</Link>
        </div>
      </div>
    </div>
  );
}

function RightAdsCard() {
  return (
    <div className={`relative overflow-hidden ${BOX} p-5`} style={FONT}>
      <svg aria-hidden="true" viewBox="0 0 320 200" fill="none" className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none">
        <path d="M -20 130 C 40 110, 115 75, 115 30 C 115 -8, 42 -10, 40 38 C 38 95, 155 150, 330 100" stroke="#3B82F6" strokeOpacity="0.16" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#3B82F6]"><IoSparklesOutline size={13} />JobsAbroad Spotlight</span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[9.5px] font-bold uppercase tracking-wider text-[#4A4A48]">Sponsored</span>
        </div>
        <h3 className="text-[15px] font-bold text-black leading-snug">Get 3× Faster Replies From Verified Global Employers</h3>
        <p className="text-[12px] text-[#4A4A48] leading-relaxed mt-1.5">Keep your resume and target roles up to date so recruiters can match and message you directly.</p>
        <Link href="/dashboard/jobs/recommended" className={`${PILL} mt-4 w-full py-2.5 px-4 bg-[#3B82F6] text-white hover:bg-black flex items-center justify-center gap-1.5`}><IoBriefcaseOutline size={14} />Explore Matched Jobs<IoArrowForwardOutline size={13} /></Link>
      </div>
    </div>
  );
}

export default function ApplicantMessagesPage() {
  const initialConvId = useSearchParams().get("conv");
  const [tab, setTab] = useState("inbox");
  const [searchQuery, setSearchQuery] = useState("");
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserData, setCurrentUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [tabVisible, setTabVisible] = useState(false);

  const bottomRef = useRef(null);
  const desktopMessagesRef = useRef(null);
  const mobileMessagesRef = useRef(null);
  const textareaRef = useRef(null);
  const longPress = useRef(null);
  const autoSelected = useRef(false);
  const isInitialScroll = useRef(true);

  const uid = currentUser?.uid;
  const unreadOf = (c) => c.unreadCount?.[uid] || 0;
  const otherUidOf = (c) => c?.participants?.find((p) => p !== uid);
  const otherOf = (c) => ({ name: c?.otherName || c?.companyName || "Employer", photoURL: c?.otherPhotoURL || "", company: c?.companyName || "", role: c?.otherRole || c?.jobTitle || "Hiring Team" });
  const closeConv = () => { setSelectedConv(null); setMessages([]); };

  useEffect(() => {
    const sync = () => setTabVisible(!document.hidden && document.hasFocus());
    sync();
    ["visibilitychange", "focus", "blur"].forEach((ev) => (ev === "visibilitychange" ? document : window).addEventListener(ev, sync));
    return () => ["visibilitychange", "focus", "blur"].forEach((ev) => (ev === "visibilitychange" ? document : window).removeEventListener(ev, sync));
  }, []);

  useEffect(() => auth.onAuthStateChanged(async (user) => {
    setCurrentUser(user);
    if (!user) return;
    try {
      const me = await api("/api/me");
      const d = me?.user || me?.profile || me;
      if (d) setCurrentUserData({ ...d, name: `${d.firstName || ""} ${d.lastName || ""}`.trim() || d.name || "", photoURL: photoOf(d) || user.photoURL || "" });
    } catch (e) { console.error(e); }
  }), []);

  useEffect(() => {
    if (!currentUser) return;
    return listenToConversations(currentUser.uid, (convs) => {
      const mine = convs.filter((c) => c.participantRoles?.[currentUser.uid] === "applicant" || !c.participantRoles);
      setConversations(mine);
      setLoading(false);
      if (!autoSelected.current && mine.length) {
        const target = initialConvId ? mine.find((c) => c.id === initialConvId) : window.innerWidth >= 1024 ? mine.find((c) => (c.folder || "inbox") === "inbox") || mine[0] : null;
        if (target) { autoSelected.current = true; setSelectedConv(target); }
      }
    });
  }, [currentUser, initialConvId]);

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

  useEffect(() => {
    if (!selectedConv || !currentUser || !tabVisible) return;
    const hasUnread = messages.some((m) => m.senderSide === "employer" && !m.read) || unreadOf(selectedConv) > 0;
    if (!hasUnread) return;
    markConversationRead(selectedConv.id).catch(() => { });
    api("/api/messages", { method: "PATCH", body: JSON.stringify({ conversationId: selectedConv.id, readerSide: "applicant" }) }).catch(() => { });
    setConversations((prev) => prev.map((c) => (c.id === selectedConv.id ? { ...c, unreadCount: { ...(c.unreadCount || {}), [currentUser.uid]: 0 } } : c)));
  }, [selectedConv?.id, currentUser, messages, tabVisible]);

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
      const res = await api("/api/messages", { method: "POST", body: JSON.stringify({ conversationId: selectedConv.id, text, senderSide: "applicant" }) });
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
    setMessages((prev) => [...prev, { id: tempId, conversationId: selectedConv.id, senderId: uid, senderSide: "applicant", text, read: false, status: "sending", createdAt: new Date().toISOString() }]);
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

  const moveConv = async (id, folder) => {
    try { await api(`/api/messages/conversations/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ folder }) }); } catch (e) { console.error(e); }
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, folder } : c)));
    if (selectedConv?.id === id) closeConv();
  };

  const deleteConv = async (id) => {
    try {
      await api(`/api/messages/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (selectedConv?.id === id) closeConv();
    } catch (e) { console.error(e); }
    setDeleteTarget(null);
  };

  const openMenu = (e, conv) => {
    e.preventDefault(); e.stopPropagation();
    const pt = e.touches?.[0];
    setMenu({ x: Math.min(e.clientX ?? pt?.clientX ?? 0, window.innerWidth - 185), y: Math.min(e.clientY ?? pt?.clientY ?? 0, window.innerHeight - 170), conv });
  };
  const endPress = () => clearTimeout(longPress.current);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      const folder = c.folder || "inbox";
      if (tab === "unread" ? folder !== "inbox" || !unreadOf(c) : folder !== tab) return false;
      if (!q) return true;
      const o = otherOf(c);
      return `${o.name || ""} ${o.company || ""} ${c.lastMessage || ""}`.toLowerCase().includes(q);
    });
  }, [conversations, tab, searchQuery, uid]);

  const availableQuickReplies = useMemo(() => {
    const sent = new Set(messages.filter((m) => (m.senderSide ? m.senderSide === "applicant" : m.senderId === uid)).map((m) => (m.text || "").trim().toLowerCase()));
    return QUICK_REPLIES.filter((qr) => !sent.has(qr.trim().toLowerCase()));
  }, [messages, uid]);

  const unreadInbox = conversations.filter((c) => (c.folder || "inbox") === "inbox" && unreadOf(c) > 0).length;
  const myName = currentUserData?.name || currentUser?.displayName || currentUser?.email?.split("@")[0] || "You";
  const otherUid = selectedConv ? otherUidOf(selectedConv) : null;
  const other = selectedConv ? otherOf(selectedConv) : {};

  const searchBar = (size, text, clearable) => (
    <>
      <IoSearchOutline size={size} className="text-[#4A4A48] shrink-0" />
      <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search messages" className={`w-full bg-transparent outline-none text-black placeholder:text-[#4A4A48] ${text}`} />
      {clearable && searchQuery && <button type="button" onClick={() => setSearchQuery("")} className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center"><IoCloseCircle size={size} /></button>}
    </>
  );

  const conversationList = (
    <div className="flex-1 overflow-y-auto divide-y divide-[#EFEFEA]">
      {loading ? <div className="flex justify-center items-center h-28"><div className="w-6 h-6 rounded-full border-2 border-[#3B82F6] border-t-transparent animate-spin" /></div>
        : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-5 text-center gap-2">
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#EFEFEA] flex items-center justify-center"><IoChatbubbleOutline size={19} className="text-[#4A4A48]" /></div>
            <p className="text-[13px] font-bold text-black">{searchQuery ? "No matching conversations" : EMPTY[tab] || "No messages yet"}</p>
            <p className="text-[11.5px] text-[#4A4A48]">{searchQuery ? "Try searching another employer or keyword." : "Employers you apply to will reach out to you here."}</p>
          </div>
        ) : filtered.map((conv) => {
          const ouid = otherUidOf(conv);
          const o = otherOf(conv);
          const unread = unreadOf(conv);
          return (
            <div key={conv.id} className="relative group" onContextMenu={(e) => openMenu(e, conv)} onTouchStart={(e) => (longPress.current = setTimeout(() => openMenu(e, conv), 500))} onTouchEnd={endPress} onTouchMove={endPress}>
              <button type="button" onClick={() => setSelectedConv(conv)} className={`w-full flex items-start gap-3 px-4 py-3.5 pr-11 text-left border-none cursor-pointer transition-colors border-l-[3px] ${selectedConv?.id === conv.id ? "bg-[#3B82F6]/[0.08] border-l-[#3B82F6]" : "bg-transparent hover:bg-white border-l-transparent"}`}>
                <Avatar name={o.name} photoURL={o.photoURL} uid={ouid} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] truncate font-bold text-black">{o.name || "Employer"}</span>
                    <span className="text-[11px] text-[#4A4A48] shrink-0">{timeAgo(conv.lastMessageAt)}</span>
                  </div>
                  {o.company && <p className="text-[11px] font-bold text-[#3B82F6] truncate mt-0.5">{o.company}</p>}
                  <div className="flex items-center justify-between gap-1.5 mt-0.5">
                    <p className={`text-[12px] truncate ${unread ? "text-black font-bold" : "text-[#4A4A48] font-normal"}`}>{conv.lastMessage || "No messages yet"}</p>
                    {unread > 0 && <span className="shrink-0 min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#3B82F6] text-white text-[10px] font-bold flex items-center justify-center">{unread > 9 ? "9+" : unread}</span>}
                  </div>
                </div>
              </button>
              <button type="button" aria-label="Conversation options" onClick={(e) => { e.stopPropagation(); window.innerWidth < 1024 ? setSheet(conv) : openMenu(e, conv); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 lg:opacity-0 lg:group-hover:opacity-100 opacity-100 w-7 h-7 flex items-center justify-center rounded-full bg-white border border-[#EFEFEA] hover:border-black cursor-pointer transition-all text-black"><IoEllipsisVertical size={13} /></button>
            </div>
          );
        })}
    </div>
  );

  const inputBar = (
    <div className="px-4 py-3 border-t border-[#EFEFEA] bg-white shrink-0 space-y-2.5">
      {availableQuickReplies.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {availableQuickReplies.map((qr) => (
            <button key={qr} type="button" onClick={() => handleQuickReply(qr)} className="px-3 py-1 rounded-full bg-white border border-[#3B82F6] text-[#3B82F6] hover:bg-[#3B82F6] hover:text-white text-[11.5px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0">{qr}</button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="flex-1 flex items-end rounded-2xl px-3.5 py-2 border border-[#EFEFEA] bg-[#FCFCFA] focus-within:border-black transition-colors">
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => { setInputText(e.target.value); e.target.style.height = "38px"; e.target.style.height = Math.min(e.target.scrollHeight, 108) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder="Write a message..."
            style={{ height: 38, maxHeight: 108, paddingTop: 4 }}
            className="flex-1 bg-transparent text-[13px] text-black outline-none resize-none placeholder:text-[#4A4A48]"
          />
        </div>
        <button type="button" onClick={handleSend} disabled={!inputText.trim()} className={`h-10 px-4 rounded-full flex items-center justify-center gap-1.5 shrink-0 border transition-colors text-[12px] font-bold ${inputText.trim() ? "bg-black text-white border-black hover:bg-[#3B82F6] hover:border-[#3B82F6] cursor-pointer" : "bg-[#FCFCFA] text-[#8A8A86] border-[#EFEFEA] cursor-default"}`}>
          <span>Send</span><IoSendOutline size={13} />
        </button>
      </div>
    </div>
  );

  const renderMessagesBody = (scrollRef) => (
    <div ref={scrollRef} className="flex-1 overflow-y-auto bg-white" style={{ minHeight: 0 }}>
      <div className="flex flex-col gap-3 px-5 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-2.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center"><IoChatbubbleOutline size={22} className="text-[#3B82F6]" /></div>
            <p className="text-[13.5px] font-bold text-black">Start the conversation</p>
            <p className="text-[12px] text-[#4A4A48]">Send a message or tap a quick reply below.</p>
          </div>
        ) : messages.map((msg, i) => {
          const isMe = msg.senderSide ? msg.senderSide === "applicant" : msg.senderId === uid;
          const prev = messages[i - 1];
          const prevIsMe = prev ? (prev.senderSide ? prev.senderSide === "applicant" : prev.senderId === uid) : null;
          const first = prevIsMe !== isMe;
          const senderName = isMe ? myName : other.name || "Employer";
          return (
            <div key={msg.id} className={`flex gap-2.5 items-start ${isMe ? "flex-row-reverse" : "flex-row"}`}>
              <div className="shrink-0" style={{ width: 32 }}>{first && <Avatar name={senderName} photoURL={isMe ? currentUserData?.photoURL : other.photoURL} uid={isMe ? uid : otherUid} size={32} />}</div>
              <div className={`flex flex-col max-w-[72%] gap-1 ${isMe ? "items-end" : "items-start"}`}>
                {first && <div className="flex items-center gap-1.5 px-1"><span className="text-[11.5px] font-bold text-black">{isMe ? "You" : senderName}</span><span className="text-[10.5px] text-[#4A4A48]">· {formatTime(msg.createdAt)}</span></div>}
                <div className={`px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${isMe ? `bg-black text-white ${msg.status === "sending" ? "opacity-75" : ""}` : "bg-[#FCFCFA] text-black border border-[#EFEFEA]"}`} style={{ borderRadius: isMe ? "16px 4px 16px 16px" : "4px 16px 16px 16px" }}>{msg.text}</div>
                {isMe && (
                  <div className="flex items-center gap-1 px-1 text-[10px] font-bold">
                    {msg.status === "sending" ? <IoTimeOutline size={12} className="text-[#4A4A48]" />
                      : msg.status === "failed" ? <button type="button" onClick={() => handleRetry(msg)} className="inline-flex items-center gap-1 text-red-600 hover:underline bg-transparent border-none cursor-pointer p-0"><IoAlertCircleOutline size={12} /> Failed · Retry</button>
                        : msg.read ? <IoCheckmarkDoneOutline size={14} className="text-[#3B82F6]" /> : <IoCheckmarkOutline size={13} className="text-[#4A4A48]" />}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );

  const tabClass = (active) => `rounded-full font-bold border cursor-pointer ${active ? "bg-black text-white border-black" : "bg-white text-black border-[#EFEFEA] hover:border-black"}`;

  return (
    <div className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-2" style={FONT}>
      <div className="max-w-[1440px] mx-auto">
        <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-9 ${BOX} flex flex-col overflow-hidden`} style={{ height: "calc(100vh - 124px)", minHeight: 540 }}>
            <div className="bg-white border-b border-[#EFEFEA] px-4 pt-3 pb-2.5 shrink-0">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 max-w-md">
                  <h1 className="text-[17px] font-bold text-black shrink-0">Messaging</h1>
                  <div className="flex-1 h-8 px-3 rounded-lg bg-[#FCFCFA] border border-[#EFEFEA] focus-within:border-black flex items-center gap-2 transition-colors">{searchBar(14, "text-[12.5px]", true)}</div>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A4A48]">{filtered.length} {filtered.length === 1 ? "Conversation" : "Conversations"}</span>
              </div>
              <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                {FOLDER_TABS.map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setTab(id)} className={`${tabClass(tab === id)} px-3.5 py-1 text-[12px] transition-colors flex items-center gap-1.5`}>
                    <span>{label}</span>{id === "unread" && unreadInbox > 0 && <span className={`px-1.5 rounded-full text-[10px] ${tab === id ? "bg-[#3B82F6] text-white" : "bg-[#FCFCFA] text-black"}`}>{unreadInbox}</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="w-[320px] xl:w-[345px] shrink-0 border-r border-[#EFEFEA] bg-[#FCFCFA] flex flex-col overflow-hidden">{conversationList}</div>
              <div className="flex-1 flex flex-col bg-white min-w-0 overflow-hidden">
                {selectedConv ? (
                  <>
                    <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[#EFEFEA] bg-white shrink-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5"><p className="text-[14.5px] font-bold text-black truncate">{other.name || "Employer"}</p><IoCheckmarkCircle size={14} className="text-[#3B82F6] shrink-0" /></div>
                        <p className="text-[11.5px] text-[#4A4A48] truncate">{other.role}{other.company ? ` at ${other.company}` : ""}</p>
                      </div>
                      <button type="button" onClick={(e) => openMenu(e, selectedConv)} className={`${ROUND_BTN} w-8 h-8 hover:border-black bg-white transition-colors`}><IoEllipsisVertical size={15} /></button>
                    </div>
                    <div className="flex items-center justify-between px-5 py-1.5 bg-[#FCFCFA] border-b border-[#EFEFEA] text-[11px] font-bold text-[#4A4A48] shrink-0">
                      <span>Direct Employer Message</span><span>{formatDate(selectedConv.lastMessageAt || selectedConv.createdAt)}</span>
                    </div>
                    {renderMessagesBody(desktopMessagesRef)}{inputBar}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-white p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center"><IoChatbubbleOutline size={26} className="text-[#3B82F6]" /></div>
                    <div><p className="text-[15px] font-bold text-black">Your Messages</p><p className="text-[12.5px] text-[#4A4A48] mt-1">Select a conversation on the left to read and reply.</p></div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="lg:col-span-3 space-y-4"><RightProfileCard userData={currentUserData} currentUser={currentUser} myName={myName} /><RightAdsCard /><DashboardFooterLinks /></div>
        </div>

        <div className="lg:hidden space-y-4">
          <div className={`${BOX} overflow-hidden`}>
            {!selectedConv ? (
              <>
                <div className="bg-white border-b border-[#EFEFEA] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between"><h1 className="text-[17px] font-bold text-black">Messaging</h1><span className="text-[11px] font-bold text-[#4A4A48]">{filtered.length} chats</span></div>
                  <div className="h-9 px-3 rounded-lg bg-[#FCFCFA] border border-[#EFEFEA] focus-within:border-black flex items-center gap-2">{searchBar(14, "text-[13px]", false)}</div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">{FOLDER_TABS.map(([id, label]) => <button key={id} type="button" onClick={() => setTab(id)} className={`${tabClass(tab === id)} px-3 py-1 text-[11.5px] shrink-0`}>{label}</button>)}</div>
                </div>
                <div className="max-h-[460px] overflow-y-auto">{conversationList}</div>
              </>
            ) : (
              <div className="flex flex-col h-[calc(100dvh-130px)] min-h-[600px] bg-white">
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[#EFEFEA] shrink-0">
                  <button type="button" onClick={closeConv} className={`${ROUND_BTN} w-8 h-8 bg-[#FCFCFA]`}><IoArrowBackOutline size={16} /></button>
                  <Avatar name={other.name} photoURL={other.photoURL} uid={otherUid} size={36} />
                  <div className="flex-1 min-w-0"><p className="text-[13.5px] font-bold text-black truncate">{other.name || "Employer"}</p>{other.company && <p className="text-[11px] font-bold text-[#3B82F6] truncate">{other.company}</p>}</div>
                  <button type="button" onClick={() => setSheet(selectedConv)} className={`${ROUND_BTN} w-8 h-8 bg-[#FCFCFA]`}><IoEllipsisVertical size={15} /></button>
                </div>
                {renderMessagesBody(mobileMessagesRef)}{inputBar}
              </div>
            )}
          </div>
          <DashboardFooterLinks />
        </div>
      </div>

      {menu && <ActionMenu x={menu.x} y={menu.y} folder={menu.conv.folder || "inbox"} onMove={(f) => moveConv(menu.conv.id, f)} onDelete={() => setDeleteTarget(menu.conv)} onClose={() => setMenu(null)} />}
      {sheet && <ActionMenu mobile folder={sheet.folder || "inbox"} onMove={(f) => moveConv(sheet.id, f)} onDelete={() => setDeleteTarget(sheet)} onClose={() => setSheet(null)} />}
      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-black/45 z-9998" onClick={() => setDeleteTarget(null)} />
          <div className="fixed z-9999 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#FCFCFA] border border-[#EFEFEA] rounded-3xl p-6 w-80 text-center" style={{ boxShadow: "0 20px 50px rgba(0,0,0,0.18)", ...FONT }}>
            <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mb-3 mx-auto"><IoTrashOutline size={20} className="text-red-600" /></div>
            <h3 className="text-[15px] font-bold text-black mb-1">Delete conversation?</h3>
            <p className="text-[12px] text-[#4A4A48] mb-5">This will permanently delete the chat for both sides.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="flex-1 py-2.5 rounded-full border border-[#EFEFEA] bg-white text-[12px] font-bold text-black cursor-pointer hover:border-black transition-colors">Cancel</button>
              <button type="button" onClick={() => deleteConv(deleteTarget.id)} className="flex-1 py-2.5 rounded-full bg-red-600 text-white text-[12px] font-bold border-none cursor-pointer hover:bg-red-700 transition-colors">Delete</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}