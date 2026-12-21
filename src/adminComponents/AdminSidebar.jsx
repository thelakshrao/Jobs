"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import logoFull from "@/images/mainlogo.png";
import logoIcon from "@/images/logo.png";
import { canAdd } from "@/lib/adminRoles";
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  Users,
  BarChart3,
  Settings,
  UserCog,
  X,
  Menu,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Inbox,
  Mail,
  PlusCircle,
  ClipboardList,
} from "lucide-react";

const BRAND_BLUE = "#3B82F6";
const STORAGE_KEY = "adminSidebarCollapsed";
export const TOGGLE_EVENT = "admin-sidebar-toggle";

const navSections = [
  {
    title: "Overview",
    items: [
      {
        href: "/admin/dashboard",
        icon: LayoutDashboard,
        label: "Dashboard",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/admincreatejob",
        icon: PlusCircle,
        label: "Create Job",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/mailbox",
        icon: Mail,
        label: "Internal Mail",
        requiresManage: false,
        badge: "Soon",
      },
      {
        href: "/admin/dashboard/messages",
        icon: Inbox,
        label: "Query",
        requiresManage: false,
      },
    ],
  },
  {
    title: "Management",
    items: [
      {
        href: "/admin/dashboard/jobs",
        icon: Briefcase,
        label: "Jobs",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/adminjobs",
        icon: ShieldCheck,
        label: "Admin Jobs",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/job-applicants",
        icon: ClipboardList,
        label: "Job Applicants",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/employers",
        icon: Building2,
        label: "Employers",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/applicants",
        icon: Users,
        label: "Talent",
        requiresManage: false,
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        href: "/admin/dashboard/reports",
        icon: BarChart3,
        label: "Reports",
        requiresManage: false,
      },
      {
        href: "/admin/dashboard/staff",
        icon: UserCog,
        label: "Manage Staff",
        requiresManage: true,
      },
      {
        href: "/admin/dashboard/settings",
        icon: Settings,
        label: "Settings",
        requiresManage: false,
      },
    ],
  },
];

export function getStoredSidebarCollapsed() {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "true";
}

function initials(name) {
  if (!name) return "A";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [staffData, setStaffData] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(getStoredSidebarCollapsed());
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        setStaffData(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "admin_staff", user.uid));
        if (snap.exists()) setStaffData(snap.data());
      } catch (err) {
        console.error("Error fetching admin staff data:", err);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, String(next));
    window.dispatchEvent(new Event(TOGGLE_EVENT));
  };

  const canSee = (requiresManage) => {
    if (!requiresManage) return true;
    if (!staffData) return false;
    return canAdd(staffData.roles);
  };

  const isActive = (href) =>
    href === "/admin/dashboard"
      ? pathname === "/admin/dashboard"
      : pathname === href || pathname.startsWith(href + "/");

  const LogoMark = () => (
    <div className="flex items-center">
      {collapsed ? (
        <Image
          src={logoIcon}
          alt="Jobs Abroad"
          width={36}
          height={36}
          className="rounded-xl shrink-0 object-contain"
          priority
        />
      ) : (
        <Image
          src={logoFull}
          alt="Jobs Abroad"
          width={145}
          height={36}
          className="object-contain h-8 w-auto"
          priority
        />
      )}
    </div>
  );

  const WorkspaceCard = () => {
    if (!staffData) return null;
    return (
      <div
        className={`mx-3 mt-3 mb-1 rounded-2xl border border-black/10 bg-[#FCFCFA] p-2.5 flex items-center gap-2.5 ${collapsed ? "justify-center px-1.5" : ""
          }`}
        title={collapsed ? staffData.name : undefined}
      >
        <div className="relative w-8 h-8 shrink-0 rounded-xl bg-[#000000] text-[#FCFCFA] flex items-center justify-center text-[11px] font-extrabold">
          {initials(staffData.name)}
          <span
            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#FCFCFA]"
            style={{ backgroundColor: BRAND_BLUE }}
          />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-extrabold text-[#000000] truncate">
                {staffData.name || "Admin"}
              </p>
            </div>
            <p className="text-[10px] font-semibold text-black/50 truncate">
              {staffData.employee_id ||
                (Array.isArray(staffData.roles)
                  ? staffData.roles[0]
                  : "Internal Staff")}
            </p>
          </div>
        )}
      </div>
    );
  };

  const NavList = ({ onClick }) => (
    <nav className="flex flex-col gap-4 px-3 py-3 flex-1 overflow-y-auto">
      {navSections.map((section) => {
        const visibleItems = section.items.filter((item) =>
          canSee(item.requiresManage),
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={section.title} className="space-y-0.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-black/40">
                {section.title}
              </p>
            )}
            {visibleItems.map(({ href, icon: Icon, label, badge }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClick}
                  title={collapsed ? label : undefined}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all no-underline ${collapsed ? "justify-center" : ""
                    } ${active
                      ? "bg-[#000000] text-[#FCFCFA] shadow-xs"
                      : "text-black/65 hover:bg-black/5 hover:text-[#000000]"
                    }`}
                >
                  <Icon
                    size={17}
                    className="shrink-0"
                    style={{ color: active ? BRAND_BLUE : undefined }}
                    strokeWidth={active ? 2.4 : 2}
                  />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1">{label}</span>
                      {badge && (
                        <span
                          className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: active
                              ? "rgba(59,130,246,0.22)"
                              : "#3B82F61A",
                            color: BRAND_BLUE,
                          }}
                        >
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      <aside
        className={`hidden md:flex fixed left-0 top-0 bottom-0 flex-col z-40 bg-white border-r border-black/10 transition-all duration-200 ${collapsed ? "w-20" : "w-60"
          }`}
      >
        <div
          className={`flex items-center h-16 shrink-0 border-b border-black/8 ${collapsed ? "justify-center px-2" : "px-5"
            }`}
        >
          <LogoMark />
        </div>
        <WorkspaceCard />
        <NavList />
        <div className="px-3 pb-4 pt-2 shrink-0 border-t border-black/8">
          <button
            onClick={toggleCollapse}
            className={`flex items-center gap-2 w-full px-3 py-2.5 rounded-xl text-xs font-bold text-black/60 hover:bg-black/5 hover:text-[#000000] transition-colors cursor-pointer ${collapsed ? "justify-center" : ""
              }`}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            {!collapsed && "Collapse Sidebar"}
          </button>
        </div>
      </aside>

      <div className="md:hidden fixed top-0 left-0 right-0 z-50 h-14 flex items-center justify-between px-4 bg-[#FCFCFA]/95 backdrop-blur-md border-b border-black/10">
        <div className="flex items-center">
          <button
            onClick={() => setMobileOpen(true)}
            className="flex items-center justify-center w-9 h-9 -ml-1.5 rounded-xl text-[#000000] hover:bg-black/5 transition-colors mr-2.5 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu size={21} />
          </button>
          <LogoMark />
        </div>
        {staffData && (
          <div className="w-8 h-8 shrink-0 rounded-xl bg-[#000000] text-[#FCFCFA] flex items-center justify-center text-[11px] font-extrabold">
            {initials(staffData.name)}
          </div>
        )}
      </div>

      <div
        className={`md:hidden fixed inset-0 z-60 bg-black/40 backdrop-blur-xs transition-opacity duration-300 ${mobileOpen
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
          }`}
        onClick={() => setMobileOpen(false)}
      />

      <div
        className={`md:hidden fixed top-0 left-0 bottom-0 z-70 w-72 max-w-[85vw] flex flex-col bg-white border-r border-black/10 transition-transform duration-300 ease-in-out ${mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex items-center justify-between px-5 h-16 shrink-0 border-b border-black/8">
          <LogoMark />
          <button
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center w-9 h-9 rounded-xl text-black/60 hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>
        <WorkspaceCard />
        <NavList onClick={() => setMobileOpen(false)} />
      </div>
    </>
  );
}