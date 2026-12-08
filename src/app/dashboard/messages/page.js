"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  listenToConversations,
  listenToMessages,
  sendMessage,
  markConversationRead,
} from "@/lib/messaging";
import { doc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";
import {
  IoChatbubbleOutline,
  IoSendOutline,
  IoArrowBackOutline,
  IoMailOutline,
  IoArchiveOutline,
  IoWarningOutline,
  IoEllipsisVertical,
  IoTrashOutline,
  IoSearchOutline,
  IoCloseCircle,
  IoSparklesOutline,
  IoBriefcaseOutline,
  IoLocationOutline,
  IoCheckmarkCircle,
  IoArrowForwardOutline,
} from "react-icons/io5";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";

const FONT_STACK = "Arial, Helvetica, sans-serif";

function timeAgo(ts) {
  if (!ts) return "";
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(date.getTime())) return "";
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(ts) {
  if (!ts) return "";
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateLabel(ts) {
  if (!ts) return "";
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function Avatar({ name, photoURL, uid, size = 44 }) {
  const [imgErr, setImgErr] = useState(false);
  const initials = name
    ? name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : uid
      ? uid[0].toUpperCase()
      : "E";

  const px = `${size}px`;
  if (photoURL && !imgErr) {
    return (
      <img
        src={photoURL}
        alt={name || "User"}
        onError={() => setImgErr(true)}
        className="rounded-full object-cover shrink-0 border border-[#EFEFEA] bg-white"
        style={{ width: px, height: px }}
      />
    );
  }
  return (
    <div
      className="rounded-full flex items-center justify-center font-bold shrink-0 bg-black text-white"
      style={{ width: px, height: px, fontSize: size * 0.34 }}
    >
      {initials}
    </div>
  );
}

async function fetchSenderInfo(uid, conv) {
  let name = conv?.companyName || "";
  let photoURL = "";
  let company = conv?.companyName || "";
  let role = conv?.jobTitle || "Hiring Team";

  try {
    if (conv?.companyId) {
      const compSnap = await getDoc(doc(db, "companies", conv.companyId));
      if (compSnap.exists()) {
        const d = compSnap.data();
        company = d.company || company;
        name = company || name;
        photoURL = d.logo || d.logoURL || "";
      }
    }
    if (!name || !photoURL) {
      const userSnap = await getDoc(doc(db, "users", uid));
      if (userSnap.exists()) {
        const d = userSnap.data();
        if (!name) {
          name =
            `${d.firstName || ""} ${d.lastName || ""}`.trim() ||
            d.name ||
            d.displayName ||
            "";
        }
        if (!photoURL) {
          photoURL =
            d.profilePicture || d.profilePhoto || d.photo || d.photoURL || "";
        }
        if (d.role || d.title) role = d.role || d.title;
      }
    }
  } catch (e) {
    console.error("fetchSenderInfo error:", e);
  }
  return { name: name || "Employer", photoURL, company, role };
}

async function updateConversationFolder(convId, folder) {
  try {
    await updateDoc(doc(db, "conversations", convId), { folder });
  } catch (e) {
    console.error("updateConversationFolder error:", e);
  }
}

const FOLDER_TABS = [
  { id: "inbox", label: "Focused", icon: IoMailOutline },
  { id: "unread", label: "Unread", icon: IoChatbubbleOutline },
  { id: "archive", label: "Archive", icon: IoArchiveOutline },
  { id: "spam", label: "Spam", icon: IoWarningOutline },
];

const QUICK_REPLIES = [
  "Thank you for reaching out!",
  "I'm interested in learning more.",
  "When works best for a quick call?",
  "I've updated my profile & resume.",
];

function ContextMenu({ x, y, convFolder, onMove, onDelete, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [onClose]);

  const moveOptions = [
    { id: "inbox", label: "Inbox", icon: IoMailOutline },
    { id: "archive", label: "Archive", icon: IoArchiveOutline },
    { id: "spam", label: "Spam", icon: IoWarningOutline },
  ].filter((t) => t.id !== convFolder);

  return (
    <div
      ref={ref}
      className="fixed z-9999 bg-white rounded-2xl border border-[#EFEFEA] py-1.5 min-w-44"
      style={{
        top: y,
        left: x,
        boxShadow: "0 12px 32px rgba(0,0,0,0.12)",
        fontFamily: FONT_STACK,
      }}
    >
      {moveOptions.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            onMove(id);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-4 py-2 text-[12.5px] font-bold text-black hover:bg-[#FCFCFA] transition-colors border-none bg-transparent cursor-pointer text-left"
        >
          <Icon size={14} className="text-[#4A4A48]" />
          Move to {label}
        </button>
      ))}
      <div className="my-1 border-t border-[#EFEFEA]" />
      <button
        type="button"
        onClick={() => {
          onDelete();
          onClose();
        }}
        className="w-full flex items-center gap-2.5 px-4 py-2 text-[12.5px] font-bold text-red-600 hover:bg-red-50 transition-colors border-none bg-transparent cursor-pointer text-left"
      >
        <IoTrashOutline size={14} />
        Delete chat
      </button>
    </div>
  );
}

function MobileActionSheet({ convFolder, onMove, onDelete, onClose }) {
  const moveOptions = [
    { id: "inbox", label: "Inbox", icon: IoMailOutline },
    { id: "archive", label: "Archive", icon: IoArchiveOutline },
    { id: "spam", label: "Spam", icon: IoWarningOutline },
  ].filter((t) => t.id !== convFolder);

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-9998" onClick={onClose} />
      <div
        className="fixed bottom-0 left-0 right-0 z-9999 bg-white rounded-t-3xl pb-8 pt-3 border-t border-[#EFEFEA]"
        style={{ fontFamily: FONT_STACK }}
      >
        <div className="w-10 h-1 bg-[#D4D4CE] rounded-full mx-auto mb-4" />
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A4A48] px-5 mb-2">
          Move conversation
        </p>
        {moveOptions.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onMove(id);
              onClose();
            }}
            className="w-full flex items-center gap-3 px-5 py-3 text-[14px] font-bold text-black hover:bg-[#FCFCFA] border-none bg-transparent cursor-pointer text-left"
          >
            <Icon size={17} className="text-[#4A4A48]" />
            Move to {label}
          </button>
        ))}
        <div className="mx-5 my-2 border-t border-[#EFEFEA]" />
        <button
          type="button"
          onClick={() => {
            onDelete();
            onClose();
          }}
          className="w-full flex items-center gap-3 px-5 py-3 text-[14px] font-bold text-red-600 hover:bg-red-50 border-none bg-transparent cursor-pointer text-left"
        >
          <IoTrashOutline size={17} />
          Delete chat
        </button>
      </div>
    </>
  );
}

function DeleteConfirmModal({ onConfirm, onCancel }) {
  return (
    <>
      <div className="fixed inset-0 bg-black/45 z-9998" onClick={onCancel} />
      <div
        className="fixed z-9999 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#FCFCFA] border border-[#EFEFEA] rounded-3xl p-6 w-80 text-center"
        style={{
          boxShadow: "0 20px 50px rgba(0,0,0,0.18)",
          fontFamily: FONT_STACK,
        }}
      >
        <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mb-3 mx-auto">
          <IoTrashOutline size={20} className="text-red-600" />
        </div>
        <h3 className="text-[15px] font-bold text-black mb-1">
          Delete conversation?
        </h3>
        <p className="text-[12px] text-[#4A4A48] mb-5">
          This will permanently delete the chat for both sides.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-full border border-[#EFEFEA] bg-white text-[12px] font-bold text-black cursor-pointer hover:border-black transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-full bg-red-600 text-white text-[12px] font-bold border-none cursor-pointer hover:bg-red-700 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </>
  );
}

function RightProfileCard({ userData, currentUser, myName }) {
  const role =
    userData?.freelanceRole ||
    userData?.about?.currentRole ||
    userData?.title ||
    (Array.isArray(userData?.lookingForRoles) &&
      userData.lookingForRoles[0]) ||
    "Job Seeker";

  const location = [
    userData?.city || userData?.location,
    userData?.state,
    userData?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const skills = Array.isArray(userData?.skills)
    ? userData.skills.slice(0, 4)
    : [];

  return (
    <div
      className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] overflow-hidden"
      style={{ fontFamily: FONT_STACK }}
    >
      <div className="h-16 bg-black relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 320 80"
          fill="none"
          className="absolute inset-0 w-full h-full object-cover"
        >
          <path
            d="M -10 55 C 50 45, 110 15, 180 20 C 240 25, 275 55, 330 35"
            stroke="#3B82F6"
            strokeOpacity="0.45"
            strokeWidth="14"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="px-5 pb-5 -mt-8 relative z-10">
        <div className="flex items-end justify-between">
          <div className="p-1 rounded-full bg-[#FCFCFA]">
            <Avatar
              name={myName}
              photoURL={userData?.photoURL}
              uid={currentUser?.uid}
              size={58}
            />
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[10px] font-bold text-black uppercase tracking-wider">
            <IoCheckmarkCircle size={12} className="text-[#3B82F6]" />
            Active Profile
          </span>
        </div>

        <div className="mt-2.5">
          <Link
            href="/dashboard/profile"
            className="text-[16px] font-bold text-black hover:text-[#3B82F6] transition-colors block truncate"
          >
            {myName}
          </Link>
          <p className="text-[12px] font-bold text-[#3B82F6] mt-0.5 truncate">
            {role}
          </p>
          {location && (
            <p className="text-[11.5px] text-[#4A4A48] mt-1 flex items-center gap-1 truncate">
              <IoLocationOutline size={12} className="shrink-0 text-black" />
              {location}
            </p>
          )}
        </div>

        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-[#EFEFEA]">
            {skills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[10.5px] font-bold text-black"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-[#EFEFEA] flex items-center gap-2">
          <Link
            href="/dashboard/profile"
            className="flex-1 py-2 px-3 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold uppercase tracking-wider text-center transition-colors"
          >
            View Profile
          </Link>
          <Link
            href="/dashboard/saved-jobs"
            className="py-2 px-3.5 rounded-full bg-white text-black border border-[#EFEFEA] hover:border-black text-[11px] font-bold uppercase tracking-wider text-center transition-colors"
          >
            My Jobs
          </Link>
        </div>
      </div>
    </div>
  );
}

function RightAdsCard() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-5"
      style={{ fontFamily: FONT_STACK }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 200"
        fill="none"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none"
      >
        <path
          d="M -20 130 C 40 110, 115 75, 115 30 C 115 -8, 42 -10, 40 38 C 38 95, 155 150, 330 100"
          stroke="#3B82F6"
          strokeOpacity="0.16"
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#3B82F6]">
            <IoSparklesOutline size={13} />
            JobsAbroad Spotlight
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[9.5px] font-bold uppercase tracking-wider text-[#4A4A48]">
            Sponsored
          </span>
        </div>

        <h3 className="text-[15px] font-bold text-black leading-snug">
          Get 3× Faster Replies From Verified Global Employers
        </h3>
        <p className="text-[12px] text-[#4A4A48] leading-relaxed mt-1.5">
          Keep your resume and target roles up to date so recruiters can match
          and message you directly.
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/dashboard/jobs/recommended"
            className="w-full py-2.5 px-4 rounded-full bg-[#3B82F6] text-white hover:bg-black text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
          >
            <IoBriefcaseOutline size={14} />
            Explore Matched Jobs
            <IoArrowForwardOutline size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ApplicantMessagesPage() {
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get("conv");

  const [tab, setTab] = useState("inbox");
  const [searchQuery, setSearchQuery] = useState("");
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserData, setCurrentUserData] = useState(null);
  const [otherUserData, setOtherUserData] = useState({});
  const [loading, setLoading] = useState(true);
  const [contextMenu, setContextMenu] = useState(null);
  const [mobileSheet, setMobileSheet] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const fetchedUids = useRef(new Set());
  const longPressTimer = useRef(null);
  const autoSelectedRef = useRef(false);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const snap = await getDoc(doc(db, "users", user.uid));
          if (snap.exists()) {
            const d = snap.data();
            setCurrentUserData({
              ...d,
              name: `${d.firstName || ""} ${d.lastName || ""}`.trim(),
              photoURL:
                d.profilePicture ||
                d.profilePhoto ||
                d.photo ||
                d.photoURL ||
                user.photoURL ||
                "",
            });
          }
        } catch (e) {
          console.error(e);
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = listenToConversations(currentUser.uid, async (convs) => {
      const applicantConvs = convs.filter(
        (c) =>
          c.participantRoles?.[currentUser.uid] === "applicant" ||
          !c.participantRoles
      );
      setConversations(applicantConvs);
      setLoading(false);

      if (!autoSelectedRef.current && applicantConvs.length > 0) {
        const target = initialConvId
          ? applicantConvs.find((c) => c.id === initialConvId)
          : window.innerWidth >= 1024
            ? applicantConvs.find((c) => (c.folder || "inbox") === "inbox") ||
            applicantConvs[0]
            : null;
        if (target) {
          autoSelectedRef.current = true;
          setSelectedConv(target);
        }
      }

      const toFetch = applicantConvs
        .map((c) => ({
          uid: c.participants.find((p) => p !== currentUser.uid),
          conv: c,
        }))
        .filter(({ uid }) => uid && !fetchedUids.current.has(uid));

      if (!toFetch.length) return;
      toFetch.forEach(({ uid }) => fetchedUids.current.add(uid));
      const results = await Promise.all(
        toFetch.map(({ uid, conv }) =>
          fetchSenderInfo(uid, conv).then((info) => [uid, info])
        )
      );
      setOtherUserData((prev) => ({ ...prev, ...Object.fromEntries(results) }));
    });
    return () => unsub();
  }, [currentUser, initialConvId]);

  useEffect(() => {
    if (!selectedConv || !currentUser) return;
    const unsub = listenToMessages(selectedConv.id, (msgs) => {
      setMessages(msgs);
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        80
      );
    });
    markConversationRead(selectedConv.id, currentUser.uid).catch(() => { });
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConv.id
          ? {
            ...c,
            unreadCount: { ...(c.unreadCount || {}), [currentUser.uid]: 0 },
          }
          : c
      )
    );
    return () => unsub();
  }, [selectedConv?.id, currentUser]);

  const handleSend = async (overrideText) => {
    const textToSend =
      typeof overrideText === "string" ? overrideText : inputText;
    if (!textToSend.trim() || !selectedConv || sending) return;
    setSending(true);
    try {
      const otherUid = selectedConv.participants.find(
        (p) => p !== currentUser.uid
      );
      await sendMessage(selectedConv.id, textToSend.trim(), otherUid);
      setInputText("");
      if (textareaRef.current) textareaRef.current.style.height = "38px";
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaChange = (e) => {
    setInputText(e.target.value);
    e.target.style.height = "38px";
    e.target.style.height = Math.min(e.target.scrollHeight, 108) + "px";
  };

  const handleSelectConv = (conv) => {
    setSelectedConv(conv);
    if (currentUser) {
      markConversationRead(conv.id, currentUser.uid).catch(() => { });
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
              ...c,
              unreadCount: { ...(c.unreadCount || {}), [currentUser.uid]: 0 },
            }
            : c
        )
      );
    }
  };

  const handleMoveConv = async (convId, folder) => {
    await updateConversationFolder(convId, folder);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, folder } : c))
    );
    if (selectedConv?.id === convId) {
      setSelectedConv(null);
      setMessages([]);
    }
  };

  const handleDeleteConv = async (convId) => {
    try {
      await deleteDoc(doc(db, "conversations", convId));
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (selectedConv?.id === convId) {
        setSelectedConv(null);
        setMessages([]);
      }
    } catch (e) {
      console.error(e);
    }
    setDeleteTarget(null);
  };

  const openContextMenu = useCallback((e, conv) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(
      e.clientX ?? e.touches?.[0]?.clientX ?? 0,
      window.innerWidth - 185
    );
    const y = Math.min(
      e.clientY ?? e.touches?.[0]?.clientY ?? 0,
      window.innerHeight - 170
    );
    setContextMenu({ x, y, conv });
  }, []);

  const handleTouchStart = useCallback(
    (e, conv) => {
      longPressTimer.current = setTimeout(() => openContextMenu(e, conv), 500);
    },
    [openContextMenu]
  );

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }, []);

  const getOtherUid = (conv) =>
    conv?.participants?.find((p) => p !== currentUser?.uid);

  const filteredConvs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      const folder = c.folder || "inbox";
      if (tab === "unread") {
        if (folder !== "inbox") return false;
        if ((c.unreadCount?.[currentUser?.uid] || 0) === 0) return false;
      } else if (folder !== tab) {
        return false;
      }

      if (!q) return true;
      const otherUid = getOtherUid(c);
      const other = otherUserData[otherUid] || {};
      const haystack = `${other.name || ""} ${other.company || ""} ${c.lastMessage || ""
        }`.toLowerCase();
      return haystack.includes(q);
    });
  }, [conversations, tab, searchQuery, currentUser?.uid, otherUserData]);

  const myName =
    currentUserData?.name ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "You";
  const otherUidForPanel = selectedConv ? getOtherUid(selectedConv) : null;
  const activeOther = otherUidForPanel
    ? otherUserData[otherUidForPanel] || {}
    : {};

  const renderConversationList = () => (
    <div className="flex-1 overflow-y-auto divide-y divide-[#EFEFEA]">
      {loading ? (
        <div className="flex justify-center items-center h-28">
          <div className="w-6 h-6 rounded-full border-2 border-[#3B82F6] border-t-transparent animate-spin" />
        </div>
      ) : filteredConvs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-5 text-center gap-2">
          <div className="w-11 h-11 rounded-2xl bg-white border border-[#EFEFEA] flex items-center justify-center">
            <IoChatbubbleOutline size={19} className="text-[#4A4A48]" />
          </div>
          <p className="text-[13px] font-bold text-black">
            {searchQuery
              ? "No matching conversations"
              : tab === "unread"
                ? "All caught up!"
                : tab === "archive"
                  ? "No archived chats"
                  : tab === "spam"
                    ? "No spam messages"
                    : "No messages yet"}
          </p>
          <p className="text-[11.5px] text-[#4A4A48]">
            {searchQuery
              ? "Try searching another employer or keyword."
              : "Employers you apply to will reach out to you here."}
          </p>
        </div>
      ) : (
        filteredConvs.map((conv) => {
          const otherUid = getOtherUid(conv);
          const other = otherUserData[otherUid] || {};
          const unread = conv.unreadCount?.[currentUser?.uid] || 0;
          const isSelected = selectedConv?.id === conv.id;

          return (
            <div
              key={conv.id}
              className="relative group"
              onContextMenu={(e) => openContextMenu(e, conv)}
              onTouchStart={(e) => handleTouchStart(e, conv)}
              onTouchEnd={handleTouchEnd}
              onTouchMove={handleTouchEnd}
            >
              <button
                type="button"
                onClick={() => handleSelectConv(conv)}
                style={{ fontFamily: FONT_STACK }}
                className={`w-full flex items-start gap-3 px-4 py-3.5 pr-11 text-left border-none cursor-pointer transition-colors border-l-[3px] ${isSelected
                  ? "bg-[#3B82F6]/[0.08] border-l-[#3B82F6]"
                  : "bg-transparent hover:bg-white border-l-transparent"
                  }`}
              >
                <Avatar
                  name={other.name}
                  photoURL={other.photoURL}
                  uid={otherUid}
                  size={44}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] truncate font-bold text-black">
                      {other.name || "Employer"}
                    </span>
                    <span className="text-[11px] text-[#4A4A48] shrink-0">
                      {timeAgo(conv.lastMessageAt)}
                    </span>
                  </div>

                  {other.company && (
                    <p className="text-[11px] font-bold text-[#3B82F6] truncate mt-0.5">
                      {other.company}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-1.5 mt-0.5">
                    <p
                      className={`text-[12px] truncate ${unread > 0
                        ? "text-black font-bold"
                        : "text-[#4A4A48] font-normal"
                        }`}
                    >
                      {conv.lastMessage || "No messages yet"}
                    </p>
                    {unread > 0 && (
                      <span className="shrink-0 min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#3B82F6] text-white text-[10px] font-bold flex items-center justify-center">
                        {unread > 9 ? "9+" : unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                aria-label="Conversation options"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.innerWidth < 1024) setMobileSheet(conv);
                  else openContextMenu(e, conv);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 lg:opacity-0 lg:group-hover:opacity-100 opacity-100 w-7 h-7 flex items-center justify-center rounded-full bg-white border border-[#EFEFEA] hover:border-black cursor-pointer transition-all text-black"
              >
                <IoEllipsisVertical size={13} />
              </button>
            </div>
          );
        })
      )}
    </div>
  );

  const renderInputBar = () => (
    <div className="px-4 py-3 border-t border-[#EFEFEA] bg-white shrink-0 space-y-2.5">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {QUICK_REPLIES.map((qr) => (
          <button
            key={qr}
            type="button"
            onClick={() => handleSend(qr)}
            disabled={sending}
            style={{ fontFamily: FONT_STACK }}
            className="px-3 py-1 rounded-full bg-white border border-[#3B82F6] text-[#3B82F6] hover:bg-[#3B82F6] hover:text-white text-[11.5px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0"
          >
            {qr}
          </button>
        ))}
      </div>

      <div className="flex items-end gap-2">
        <div className="flex-1 flex items-end rounded-2xl px-3.5 py-2 border border-[#EFEFEA] bg-[#FCFCFA] focus-within:border-black transition-colors">
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={handleTextareaChange}
            onKeyDown={handleKey}
            placeholder="Write a message..."
            style={{
              height: 38,
              maxHeight: 108,
              paddingTop: 4,
              fontFamily: FONT_STACK,
            }}
            className="flex-1 bg-transparent text-[13px] text-black outline-none resize-none placeholder:text-[#4A4A48]"
          />
        </div>
        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!inputText.trim() || sending}
          style={{ fontFamily: FONT_STACK }}
          className={`h-10 px-4 rounded-full flex items-center justify-center gap-1.5 shrink-0 border transition-colors text-[12px] font-bold ${inputText.trim()
            ? "bg-black text-white border-black hover:bg-[#3B82F6] hover:border-[#3B82F6] cursor-pointer"
            : "bg-[#FCFCFA] text-[#8A8A86] border-[#EFEFEA] cursor-default"
            }`}
        >
          {sending ? (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
          ) : (
            <>
              <span>Send</span>
              <IoSendOutline size={13} />
            </>
          )}
        </button>
      </div>
    </div>
  );

  const renderMessagesBody = () => (
    <div className="flex-1 overflow-y-auto bg-white" style={{ minHeight: 0 }}>
      <div className="flex flex-col gap-3 px-5 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-2.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center">
              <IoChatbubbleOutline size={22} className="text-[#3B82F6]" />
            </div>
            <p className="text-[13.5px] font-bold text-black">
              Start the conversation
            </p>
            <p className="text-[12px] text-[#4A4A48]">
              Send a message or tap a quick reply below.
            </p>
          </div>
        ) : (
          messages.map((msg, i) => {
            const isMe = msg.senderId === currentUser?.uid;
            const isFirstInGroup =
              messages[i - 1]?.senderId !== msg.senderId;
            const senderName = isMe
              ? myName
              : activeOther.name || "Employer";

            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 items-start ${isMe ? "flex-row-reverse" : "flex-row"
                  }`}
              >
                <div className="shrink-0" style={{ width: 32 }}>
                  {isFirstInGroup && (
                    <Avatar
                      name={senderName}
                      photoURL={
                        isMe
                          ? currentUserData?.photoURL
                          : activeOther.photoURL
                      }
                      uid={isMe ? currentUser?.uid : otherUidForPanel}
                      size={32}
                    />
                  )}
                </div>

                <div
                  className={`flex flex-col max-w-[72%] gap-1 ${isMe ? "items-end" : "items-start"
                    }`}
                >
                  {isFirstInGroup && (
                    <div className="flex items-center gap-1.5 px-1">
                      <span className="text-[11.5px] font-bold text-black">
                        {isMe ? "You" : senderName}
                      </span>
                      <span className="text-[10.5px] text-[#4A4A48]">
                        · {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  <div
                    className={`px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${isMe
                      ? "bg-black text-white"
                      : "bg-[#FCFCFA] text-black border border-[#EFEFEA]"
                      }`}
                    style={{
                      borderRadius: isMe
                        ? "16px 4px 16px 16px"
                        : "4px 16px 16px 16px",
                    }}
                  >
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );

  return (
    <div
      className="bg-white text-black px-4 sm:px-6 lg:px-8 pt-4 pb-2"
      style={{ fontFamily: FONT_STACK }}
    >
      <div className="max-w-[1440px] mx-auto">
        <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
          <div
            className="lg:col-span-9 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex flex-col overflow-hidden"
            style={{ height: "calc(100vh - 124px)", minHeight: 540 }}
          >
            <div className="bg-white border-b border-[#EFEFEA] px-4 pt-3 pb-2.5 shrink-0">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 max-w-md">
                  <h1 className="text-[17px] font-bold text-black shrink-0">
                    Messaging
                  </h1>
                  <div className="flex-1 h-8 px-3 rounded-lg bg-[#FCFCFA] border border-[#EFEFEA] focus-within:border-black flex items-center gap-2 transition-colors">
                    <IoSearchOutline
                      size={14}
                      className="text-[#4A4A48] shrink-0"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search messages"
                      style={{ fontFamily: FONT_STACK }}
                      className="w-full bg-transparent outline-none text-[12.5px] text-black placeholder:text-[#4A4A48]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="text-[#4A4A48] hover:text-black bg-transparent border-none cursor-pointer flex items-center"
                      >
                        <IoCloseCircle size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A4A48]">
                  {filteredConvs.length}{" "}
                  {filteredConvs.length === 1 ? "Conversation" : "Conversations"}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                {FOLDER_TABS.map(({ id, label }) => {
                  const active = tab === id;
                  const unreadCount =
                    id === "unread"
                      ? conversations.filter(
                        (c) =>
                          (c.folder || "inbox") === "inbox" &&
                          (c.unreadCount?.[currentUser?.uid] || 0) > 0
                      ).length
                      : 0;

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      style={{ fontFamily: FONT_STACK }}
                      className={`px-3.5 py-1 rounded-full text-[12px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${active
                        ? "bg-black text-white border-black"
                        : "bg-white text-black border-[#EFEFEA] hover:border-black"
                        }`}
                    >
                      <span>{label}</span>
                      {unreadCount > 0 && (
                        <span
                          className={`px-1.5 py-0 rounded-full text-[10px] ${active
                            ? "bg-[#3B82F6] text-white"
                            : "bg-[#FCFCFA] text-black"
                            }`}
                        >
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="w-[320px] xl:w-[345px] shrink-0 border-r border-[#EFEFEA] bg-[#FCFCFA] flex flex-col overflow-hidden">
                {renderConversationList()}
              </div>

              <div className="flex-1 flex flex-col bg-white min-w-0 overflow-hidden">
                {selectedConv ? (
                  <>
                    <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[#EFEFEA] bg-white shrink-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[14.5px] font-bold text-black truncate">
                            {activeOther.name || "Employer"}
                          </p>
                          <IoCheckmarkCircle
                            size={14}
                            className="text-[#3B82F6] shrink-0"
                          />
                        </div>
                        <p className="text-[11.5px] text-[#4A4A48] truncate">
                          {activeOther.role}
                          {activeOther.company
                            ? ` at ${activeOther.company}`
                            : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => openContextMenu(e, selectedConv)}
                        className="w-8 h-8 flex items-center justify-center rounded-full border border-[#EFEFEA] hover:border-black cursor-pointer text-black bg-white transition-colors shrink-0"
                      >
                        <IoEllipsisVertical size={15} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-5 py-1.5 bg-[#FCFCFA] border-b border-[#EFEFEA] text-[11px] font-bold text-[#4A4A48] shrink-0">
                      <span>Direct Employer Message</span>
                      <span>
                        {formatDateLabel(
                          selectedConv.lastMessageAt || selectedConv.createdAt
                        )}
                      </span>
                    </div>

                    {renderMessagesBody()}
                    {renderInputBar()}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-white p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center">
                      <IoChatbubbleOutline
                        size={26}
                        className="text-[#3B82F6]"
                      />
                    </div>
                    <div>
                      <p className="text-[15px] font-bold text-black">
                        Your Messages
                      </p>
                      <p className="text-[12.5px] text-[#4A4A48] mt-1">
                        Select a conversation on the left to read and reply.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <RightProfileCard
              userData={currentUserData}
              currentUser={currentUser}
              myName={myName}
            />
            <RightAdsCard />
            <DashboardFooterLinks />
          </div>
        </div>

        <div className="lg:hidden space-y-4">
          <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] overflow-hidden">
            {!selectedConv ? (
              <>
                <div className="bg-white border-b border-[#EFEFEA] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h1 className="text-[17px] font-bold text-black">
                      Messaging
                    </h1>
                    <span className="text-[11px] font-bold text-[#4A4A48]">
                      {filteredConvs.length} chats
                    </span>
                  </div>

                  <div className="h-9 px-3 rounded-lg bg-[#FCFCFA] border border-[#EFEFEA] focus-within:border-black flex items-center gap-2">
                    <IoSearchOutline size={14} className="text-[#4A4A48]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search messages"
                      style={{ fontFamily: FONT_STACK }}
                      className="w-full bg-transparent outline-none text-[13px] text-black placeholder:text-[#4A4A48]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {FOLDER_TABS.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`px-3 py-1 rounded-full text-[11.5px] font-bold border shrink-0 cursor-pointer ${tab === id
                          ? "bg-black text-white border-black"
                          : "bg-white text-black border-[#EFEFEA]"
                          }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-[460px] overflow-y-auto">
                  {renderConversationList()}
                </div>
              </>
            ) : (
              <div className="flex flex-col h-[540px] bg-white">
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[#EFEFEA] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedConv(null);
                      setMessages([]);
                    }}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-[#FCFCFA] border border-[#EFEFEA] cursor-pointer text-black shrink-0"
                  >
                    <IoArrowBackOutline size={16} />
                  </button>
                  <Avatar
                    name={activeOther.name}
                    photoURL={activeOther.photoURL}
                    uid={otherUidForPanel}
                    size={36}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-bold text-black truncate">
                      {activeOther.name || "Employer"}
                    </p>
                    {activeOther.company && (
                      <p className="text-[11px] font-bold text-[#3B82F6] truncate">
                        {activeOther.company}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(selectedConv)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-[#FCFCFA] border border-[#EFEFEA] cursor-pointer text-black shrink-0"
                  >
                    <IoEllipsisVertical size={15} />
                  </button>
                </div>

                {renderMessagesBody()}
                {renderInputBar()}
              </div>
            )}
          </div>

          <DashboardFooterLinks />
        </div>
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          convFolder={contextMenu.conv.folder || "inbox"}
          onMove={(folder) => {
            handleMoveConv(contextMenu.conv.id, folder);
            setContextMenu(null);
          }}
          onDelete={() => {
            setDeleteTarget(contextMenu.conv);
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}

      {mobileSheet && (
        <MobileActionSheet
          convFolder={mobileSheet.folder || "inbox"}
          onMove={(folder) => {
            handleMoveConv(mobileSheet.id, folder);
            setMobileSheet(null);
          }}
          onDelete={() => {
            setDeleteTarget(mobileSheet);
            setMobileSheet(null);
          }}
          onClose={() => setMobileSheet(null)}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          onConfirm={() => handleDeleteConv(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}