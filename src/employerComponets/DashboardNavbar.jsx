"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IoNotificationsOutline,
  IoChatbubbleOutline,
  IoPersonCircleOutline,
  IoChevronDown,
  IoCloseOutline,
  IoBusinessOutline,
  IoHelpCircleOutline,
  IoSettingsOutline,
  IoLogOutOutline,
  IoCameraOutline,
  IoShieldCheckmarkOutline,
  IoGlobeOutline,
  IoMailOutline,
  IoCallOutline,
  IoLocationOutline,
  IoLogoLinkedin,
  IoLogoGithub,
} from "react-icons/io5";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, updateDoc, setDoc } from "firebase/firestore";
import { listenToEmployerConversations } from "@/lib/messaging";
import Logo from "@/images/logo.png";
import HelpPanel from "@/employerComponets/HelpPanel";

const FONT_STACK = "Arial, Helvetica, sans-serif";
const INPUT = "w-full px-3.5 py-2.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] focus:bg-white text-[13.5px] text-[#0A0A0A] outline-none focus:border-[#3B82F6] transition-colors";

function timeAgo(ts) {
  if (!ts) return "";
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

async function uploadToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: "POST",
    body: fd,
  });
  const data = await res.json();
  if (!data.secure_url) throw new Error("Upload failed");
  return data.secure_url;
}

export default function DashboardNavbar() {
  const router = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [msgNotifs, setMsgNotifs] = useState([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [emp, setEmp] = useState(null);
  const [applicant, setApplicant] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({});
  const senderCache = useRef({});
  const dropRef = useRef(null);

  useEffect(() => {
    const onOpenModal = (e) => openModal(e.detail || "settings");
    const onOpenHelp = () => setHelpOpen(true);
    window.addEventListener("emp-open-modal", onOpenModal);
    window.addEventListener("emp-open-help", onOpenHelp);
    return () => {
      window.removeEventListener("emp-open-modal", onOpenModal);
      window.removeEventListener("emp-open-help", onOpenHelp);
    };
  });

  useEffect(() => {
    const closeOnOutside = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, []);

  useEffect(() => {
    let unsubConvs = null;
    const unsubAuth = auth.onAuthStateChanged(async (user) => {
      if (unsubConvs) { unsubConvs(); unsubConvs = null; }
      if (!user) return;

      const [empSnap, userSnap] = await Promise.all([
        getDoc(doc(db, "employers", user.uid)),
        getDoc(doc(db, "users", user.uid)),
      ]);
      const eData = empSnap.exists() ? empSnap.data() : {};
      const uData = userSnap.exists() ? userSnap.data() : {};
      setEmp(eData);
      setApplicant(uData);

      const companyId = eData.companyId || user.uid;
      unsubConvs = listenToEmployerConversations(user.uid, companyId, async (convs) => {
        const unread = convs.filter((c) => (c.unreadCount?.[user.uid] || 0) > 0);
        const items = await Promise.all(
          unread.map(async (c) => {
            const otherUid =
              c.participants?.find((p) => p !== user.uid && c.participantRoles?.[p] !== "employer") ||
              c.participants?.find((p) => p !== user.uid);
            if (!otherUid) return null;
            if (!senderCache.current[otherUid]) {
              const s = await getDoc(doc(db, "users", otherUid)).catch(() => null);
              const d = s?.exists() ? s.data() : {};
              senderCache.current[otherUid] = `${d.firstName || ""} ${d.lastName || ""}`.trim() || d.name || "Applicant";
            }
            return {
              convId: c.id,
              senderName: senderCache.current[otherUid],
              lastMessage: c.lastMessage || "Sent you a message",
              lastMessageAt: c.lastMessageAt,
              unread: c.unreadCount?.[user.uid] || 0,
            };
          })
        );
        const valid = items.filter(Boolean);
        setMsgNotifs(valid);
        setTotalUnread(valid.reduce((sum, n) => sum + n.unread, 0));
      });
    });

    return () => { if (unsubConvs) unsubConvs(); unsubAuth(); };
  }, []);

  const openModal = (type) => {
    setMenuOpen(false);
    setModal(type);
    if (type === "company") {
      setForm({
        company: emp?.company || "",
        email: emp?.email || "",
        website: emp?.website || "",
        logoURL: emp?.logoURL || "",
      });
    } else if (type === "settings") {
      setForm({
        dataConsent: emp?.dataConsent ?? true,
        emailAlerts: emp?.emailAlerts ?? true,
        instantMessages: emp?.instantMessages ?? true,
      });
    } else {
      setForm({
        firstName: emp?.firstName || applicant?.firstName || "",
        lastName: emp?.lastName || applicant?.lastName || "",
        personalEmail: emp?.personalEmail || applicant?.email || auth.currentUser?.email || "",
        phone: emp?.phone || applicant?.phone || "",
        photoURL: emp?.photoURL || applicant?.photoURL || "",
        bio: emp?.bio || applicant?.bio || "",
        location: emp?.location || [applicant?.city, applicant?.country].filter(Boolean).join(", ") || "",
        linkedin: emp?.linkedin || applicant?.linkedin || "",
        github: emp?.github || applicant?.github || "",
      });
    }
  };

  const handleImage = async (file, field) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setForm((f) => ({ ...f, [field]: url }));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;
    setSaving(true);
    try {
      const empRef = doc(db, "employers", user.uid);
      const compId = emp?.companyId || user.uid;
      if (modal === "company") {
        const cleanWeb = form.website.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
        const patch = { company: form.company.trim(), email: form.email.trim(), website: cleanWeb, logoURL: form.logoURL, updatedAt: new Date().toISOString() };
        await updateDoc(empRef, patch);
        await setDoc(doc(db, "companies", compId), patch, { merge: true });
        setEmp((p) => ({ ...p, ...patch }));
      } else if (modal === "settings") {
        const patch = {
          dataConsent: Boolean(form.dataConsent),
          emailAlerts: Boolean(form.emailAlerts),
          instantMessages: Boolean(form.instantMessages),
          updatedAt: new Date().toISOString(),
        };
        await updateDoc(empRef, patch);
        setEmp((p) => ({ ...p, ...patch }));
      } else {
        const patch = {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          personalEmail: form.personalEmail.trim(),
          phone: form.phone.trim(),
          photoURL: form.photoURL,
          bio: form.bio.trim(),
          location: form.location.trim(),
          linkedin: form.linkedin.trim(),
          github: form.github.trim(),
          updatedAt: new Date().toISOString(),
        };
        await updateDoc(empRef, patch);
        setEmp((p) => ({ ...p, ...patch }));
      }
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.setItem("empLoggedOut", "true");
    router.replace("/employer/onboarding?mode=switch");
  };

  const fullName = emp ? `${emp.firstName || ""} ${emp.lastName || ""}`.trim() : "Employer";
  const displayEmail = emp?.email || auth.currentUser?.email || "";
  const avatarSrc = emp?.photoURL || applicant?.photoURL;

  return (
    <>
      <header
        className="sticky top-0 z-40 w-full bg-[#FCFCFA]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 pt-3.5 pb-2"
        style={{ fontFamily: FONT_STACK }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center pl-12 md:pl-0">
            <Link href="/employer/dashboard" className="flex items-center shrink-0">
              <Image
                src={Logo}
                alt="Jobs Abroad"
                height={34}
                className="h-8.5 w-auto object-contain"
                priority
              />
            </Link>
          </div>

          <div className="flex items-center gap-2.5" ref={dropRef}>
            <div className="h-11 px-1.5 rounded-xl bg-white border border-[#ECECE7] shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex items-center gap-1">
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => { setNotifOpen((o) => !o); setMenuOpen(false); }}
                  className={`relative w-8.5 h-8.5 rounded-lg transition-colors flex items-center justify-center cursor-pointer ${notifOpen
                      ? "bg-[#FCFCFA] text-[#0A0A0A]"
                      : "text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A]"
                    }`}
                >
                  <IoNotificationsOutline size={18} />
                  {totalUnread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#3B82F6] text-white text-[9px] font-medium flex items-center justify-center border-2 border-white">
                      {totalUnread > 9 ? "9+" : totalUnread}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-[#ECECE7] overflow-hidden z-50"
                    style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }}
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b border-[#ECECE7] bg-[#FCFCFA]">
                      <span className="text-[13px] font-semibold text-[#0A0A0A]">Notifications</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-[#4A4A48] hover:text-[#0A0A0A] cursor-pointer">
                        <IoCloseOutline size={18} />
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#ECECE7]">
                      {msgNotifs.length === 0 ? (
                        <p className="py-10 text-center text-[12.5px] text-[#4A4A48]">No new notifications</p>
                      ) : (
                        msgNotifs.map((n) => (
                          <button
                            key={n.convId}
                            type="button"
                            onClick={() => { setNotifOpen(false); router.push(`/employer/dashboard/empmessages?conv=${n.convId}`); }}
                            className="w-full px-4 py-3 text-left hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                          >
                            <p className="text-[13px] font-medium text-[#0A0A0A] truncate">{n.senderName}</p>
                            <p className="text-[12px] text-[#4A4A48] truncate mt-0.5">{n.lastMessage}</p>
                            <p className="text-[11px] text-[#4A4A48] mt-1">{timeAgo(n.lastMessageAt)}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/employer/dashboard/empmessages"
                aria-label="Messages"
                className="w-8.5 h-8.5 rounded-lg hover:bg-[#FCFCFA] text-[#4A4A48] hover:text-[#0A0A0A] transition-colors flex items-center justify-center"
              >
                <IoChatbubbleOutline size={17} />
              </Link>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => { setMenuOpen((o) => !o); setNotifOpen(false); }}
                className="h-11 px-2.5 rounded-xl bg-white border border-[#ECECE7] shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:bg-[#FCFCFA] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                {avatarSrc ? (
                  <img src={avatarSrc} alt={fullName} className="w-7.5 h-7.5 rounded-lg object-cover shrink-0" />
                ) : (
                  <div className="w-7.5 h-7.5 rounded-lg bg-[#0A0A0A] text-white flex items-center justify-center shrink-0">
                    <IoPersonCircleOutline size={19} />
                  </div>
                )}
                <div className="hidden sm:block text-left max-w-[145px]">
                  <p className="text-[13px] font-semibold text-[#0A0A0A] truncate leading-tight">{fullName}</p>
                  <p className="text-[11px] text-[#4A4A48] truncate leading-tight mt-0.5">{displayEmail}</p>
                </div>
                <IoChevronDown className={`w-3.5 h-3.5 text-[#4A4A48] transition-transform ${menuOpen ? "rotate-180" : ""}`} />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-[#ECECE7] p-1.5 z-50"
                  style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }}
                >
                  <div className="px-3 py-2.5 border-b border-[#ECECE7] mb-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[#0A0A0A] truncate">{fullName}</p>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#FCFCFA] border border-[#ECECE7] text-[#0A0A0A] shrink-0">
                        Admin #1
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#4A4A48] truncate mt-0.5">{emp?.company || displayEmail}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openModal("profile")}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#0A0A0A] hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                  >
                    <IoPersonCircleOutline size={16} className="text-[#4A4A48]" />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openModal("company")}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#0A0A0A] hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                  >
                    <IoBusinessOutline size={16} className="text-[#4A4A48]" />
                    <span>Company Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); setHelpOpen(true); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#0A0A0A] hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                  >
                    <IoHelpCircleOutline size={16} className="text-[#4A4A48]" />
                    <span>Help</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openModal("settings")}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#0A0A0A] hover:bg-[#FCFCFA] transition-colors cursor-pointer"
                  >
                    <IoSettingsOutline size={16} className="text-[#4A4A48]" />
                    <span>Settings</span>
                  </button>

                  <div className="my-1 border-t border-[#ECECE7]" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <IoLogOutOutline size={16} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {modal && (
        <div className="fixed inset-0 z-100 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            style={{ fontFamily: FONT_STACK }}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#ECECE7] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECECE7] bg-[#FCFCFA]">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
                  {modal === "company" ? "Company Details" : modal === "settings" ? "Workspace Settings" : "Admin Profile"}
                </h2>
                {modal === "profile" && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-md bg-[#0A0A0A] text-white">
                    <IoShieldCheckmarkOutline size={12} /> Admin #1 · Creator
                  </span>
                )}
              </div>
              <button type="button" onClick={() => setModal(null)} className="w-8 h-8 rounded-lg border border-[#ECECE7] bg-white flex items-center justify-center text-[#0A0A0A] cursor-pointer">
                <IoCloseOutline size={17} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {modal === "company" ? (
                <>
                  <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]">
                    <div className="relative">
                      {form.logoURL ? (
                        <img src={form.logoURL} alt="Logo" className="w-16 h-16 rounded-xl object-cover border border-[#ECECE7]" />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center text-base font-semibold">
                          {(form.company || "JA").slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <label className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-[#3B82F6] hover:bg-[#0A0A0A] text-white flex items-center justify-center cursor-pointer transition-colors">
                        <IoCameraOutline size={14} />
                        <input type="file" accept="image/*" hidden onChange={(e) => handleImage(e.target.files?.[0], "logoURL")} />
                      </label>
                    </div>
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#0A0A0A]">Company Logo</p>
                      <p className="text-[12px] text-[#4A4A48]">{uploading ? "Uploading…" : "Shown across all your job posts"}</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1">Company Name</label>
                    <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} required className={INPUT} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1 flex items-center gap-1"><IoMailOutline size={13} /> Company Email</label>
                    <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className={INPUT} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1 flex items-center gap-1"><IoGlobeOutline size={13} /> Website</label>
                    <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} required placeholder="yourcompany.com" className={INPUT} />
                  </div>
                </>
              ) : modal === "settings" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 pb-2">
                    <button
                      type="button"
                      onClick={() => openModal("profile")}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] hover:border-[#0A0A0A] text-left transition-colors cursor-pointer"
                    >
                      <IoPersonCircleOutline size={18} className="text-[#4A4A48] shrink-0" />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#0A0A0A]">Admin Profile</p>
                        <p className="text-[11px] text-[#4A4A48]">Personal & social links</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal("company")}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] hover:border-[#0A0A0A] text-left transition-colors cursor-pointer"
                    >
                      <IoBusinessOutline size={18} className="text-[#4A4A48] shrink-0" />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#0A0A0A]">Company Details</p>
                        <p className="text-[11px] text-[#4A4A48]">Logo, email & domain</p>
                      </div>
                    </button>
                  </div>

                  {[
                    ["emailAlerts", "New Applicant Email Alerts", "Receive email alerts when candidates apply to your jobs."],
                    ["instantMessages", "Direct Candidate Messaging", "Allow shortlisted applicants to message your workspace."],
                    ["dataConsent", "Applicant CV & Contact Delivery", "Receive full candidate CVs and phone numbers on applications."],
                  ].map(([key, title, desc]) => (
                    <label key={key} className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-[#ECECE7] bg-[#FCFCFA] cursor-pointer">
                      <div>
                        <p className="text-[13px] font-semibold text-[#0A0A0A]">{title}</p>
                        <p className="text-[11.5px] text-[#4A4A48] mt-0.5">{desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(form[key])}
                        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                        className="mt-1 w-4 h-4 accent-[#3B82F6] shrink-0 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#FCFCFA] border border-[#ECECE7]">
                    <div className="relative">
                      {form.photoURL ? (
                        <img src={form.photoURL} alt="Admin" className="w-14 h-14 rounded-xl object-cover border border-[#ECECE7]" />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center font-semibold">
                          {(form.firstName || "A")[0]}
                        </div>
                      )}
                      <label className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-[#0A0A0A] text-white flex items-center justify-center cursor-pointer">
                        <IoCameraOutline size={12} />
                        <input type="file" accept="image/*" hidden onChange={(e) => handleImage(e.target.files?.[0], "photoURL")} />
                      </label>
                    </div>
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#0A0A0A]">{`${form.firstName} ${form.lastName}`.trim() || "Workspace Admin"}</p>
                      <p className="text-[11.5px] text-[#4A4A48]">Primary workspace creator · {emp?.company}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1">First Name</label>
                      <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required className={INPUT} />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1">Last Name</label>
                      <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required className={INPUT} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1 flex items-center gap-1"><IoMailOutline size={13} /> Personal Email</label>
                      <input type="email" value={form.personalEmail} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} className={INPUT} />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1 flex items-center gap-1"><IoCallOutline size={13} /> Personal Phone</label>
                      <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={INPUT} />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1 flex items-center gap-1"><IoLocationOutline size={13} /> Location</label>
                    <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, Country" className={INPUT} />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#0A0A0A] mb-1">Bio</label>
                    <textarea rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Hiring lead / founder bio…" className={INPUT} />
                  </div>

                  <div className="pt-2 border-t border-[#ECECE7] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#0A0A0A]">Social Profiles</span>
                      {(applicant?.linkedin || applicant?.github) && (
                        <button
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, linkedin: applicant.linkedin || f.linkedin, github: applicant.github || f.github }))}
                          className="text-[11.5px] font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Use applicant LinkedIn & GitHub
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="relative">
                        <IoLogoLinkedin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4A4A48]" />
                        <input value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="LinkedIn URL" className={`${INPUT} pl-9`} />
                      </div>
                      <div className="relative">
                        <IoLogoGithub size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4A4A48]" />
                        <input value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} placeholder="GitHub URL" className={`${INPUT} pl-9`} />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#ECECE7] bg-[#FCFCFA] flex justify-end gap-2.5">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-xl text-[13px] border border-[#ECECE7] bg-white text-[#0A0A0A] hover:bg-[#FCFCFA] cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-xl text-[13px] text-white bg-[#3B82F6] hover:bg-[#0A0A0A] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} role="employer" />
    </>
  );
}