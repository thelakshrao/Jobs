"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";
import {
  User,
  Mail,
  Hash,
  ShieldCheck,
  LogOut,
  Phone,
  Sparkles,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";

function getInitials(name) {
  const parts = (name || "AD").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [staffData, setStaffData] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
        setStaffData(snap.data());
        setChecking(false);
      } catch (err) {
        console.error(err);
        router.replace("/admin");
      }
    });
    return () => unsubscribe();
  }, [router]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut(auth);
    router.replace("/admin");
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const resolvedRoles = Array.isArray(staffData?.roles)
    ? staffData.roles
    : staffData?.role
      ? [staffData.role.replace("_", " ")]
      : ["Staff"];

  const infoRows = [
    { label: "Full Name", value: staffData?.name, icon: User },
    { label: "Email Address", value: staffData?.email, icon: Mail },
    { label: "Phone Number", value: staffData?.phone, icon: Phone },
    { label: "Employee ID", value: staffData?.employee_id, icon: Hash },
    {
      label: "Assigned Role",
      value: resolvedRoles.join(", "),
      icon: ShieldCheck,
      isRole: true,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main
        className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"
          }`}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight">
                Account Settings
              </h1>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
              >
                <Sparkles size={11} />
                Admin Profile
              </span>
            </div>
            <p className="text-xs sm:text-sm text-black/55 font-medium mt-1">
              View your staff credentials, role permissions, and active session.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#000000] text-[#FCFCFA] font-extrabold text-lg flex items-center justify-center shrink-0">
                {getInitials(staffData?.name)}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold text-[#000000]">
                    {staffData?.name || "Admin Staff"}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Active
                  </span>
                </div>
                <p className="text-xs font-bold text-black/45 mt-0.5 tabular-nums">
                  {staffData?.employee_id || "—"}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {resolvedRoles.map((r) => (
                    <span
                      key={r}
                      className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: "#3B82F614",
                        color: BRAND_BLUE,
                        borderColor: "#3B82F633",
                      }}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 overflow-hidden">
            <div className="px-5 py-4 border-b border-black/10 bg-[#FCFCFA]">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black/55">
                Staff Directory Information
              </h2>
            </div>
            <div className="divide-y divide-black/8">
              {infoRows.map(({ label, value, icon: Icon, isRole }) => (
                <div
                  key={label}
                  className="px-5 py-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: "#3B82F614",
                        color: BRAND_BLUE,
                      }}
                    >
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider">
                        {label}
                      </p>
                      {isRole ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {resolvedRoles.map((r) => (
                            <span
                              key={r}
                              className="text-xs font-extrabold px-2.5 py-0.5 rounded-full border"
                              style={{
                                backgroundColor: "#3B82F614",
                                color: BRAND_BLUE,
                                borderColor: "#3B82F633",
                              }}
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm font-extrabold text-[#000000] mt-0.5 truncate">
                          {value || "—"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-black/12 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#000000]">
                Device Session
              </h2>
              <p className="text-xs text-black/55 font-medium mt-0.5">
                Sign out of the Jobs Abroad admin panel on this browser.
              </p>
            </div>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold text-rose-600 bg-rose-50 border border-rose-200/80 hover:bg-rose-100 transition-colors disabled:opacity-60 cursor-pointer self-start sm:self-auto"
            >
              <LogOut size={14} />
              {loggingOut ? "Logging out…" : "Logout"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}