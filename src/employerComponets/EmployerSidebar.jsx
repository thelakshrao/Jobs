"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  IoGridOutline,
  IoAddCircleOutline,
  IoPeopleOutline,
  IoBookmarkOutline,
  IoChatbubbleOutline,
  IoSettingsOutline,
  IoHelpCircleOutline,
  IoLogOutOutline,
  IoChevronForwardOutline,
  IoChevronBackOutline,
  IoMenuOutline,
  IoCloseOutline,
} from "react-icons/io5";
import Logo from "@/images/logo.png";

const FONT_STACK = "Arial, Helvetica, sans-serif";

const NAV_ITEMS = [
  { href: "/employer/dashboard", icon: IoGridOutline, label: "Posted Jobs" },
  { href: "/employer/dashboard/create-job", icon: IoAddCircleOutline, label: "Post a Job" },
  { href: "/employer/dashboard/applicants", icon: IoPeopleOutline, label: "Applicants" },
  { href: "/employer/dashboard/shortlisted", icon: IoBookmarkOutline, label: "Shortlisted Talent" },
  { href: "/employer/dashboard/empmessages", icon: IoChatbubbleOutline, label: "Messages" },
];

export default function EmployerSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("empSidebarExpanded") === "true";
    setExpanded(saved);
    window.dispatchEvent(new CustomEvent("emp-sidebar-toggle", { detail: saved }));
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const toggleExpand = () => {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem("empSidebarExpanded", String(next));
    window.dispatchEvent(new CustomEvent("emp-sidebar-toggle", { detail: next }));
  };

  const handleLogout = () => {
    sessionStorage.setItem("empLoggedOut", "true");
    router.replace("/employer/onboarding?mode=switch");
  };

  const isActive = (href) =>
    href === "/employer/dashboard"
      ? pathname === "/employer/dashboard"
      : pathname === href || pathname.startsWith(href + "/") || pathname.startsWith(href + "?");

  return (
    <>
      <aside
        style={{ fontFamily: FONT_STACK }}
        className={`hidden md:flex fixed left-4 lg:left-6 top-20 bottom-5 z-30 flex-col bg-white border border-[#ECECE7] rounded-2xl p-1.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-200 ${expanded ? "w-56" : "w-14"
          }`}
      >
        <button
          type="button"
          onClick={toggleExpand}
          title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          className={`h-10 ${expanded ? "w-full px-3 justify-between" : "w-10 justify-center mx-auto"} rounded-xl hover:bg-[#FCFCFA] text-[#4A4A48] hover:text-[#0A0A0A] flex items-center transition-colors cursor-pointer shrink-0`}
        >
          {expanded && (
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#0A0A0A]">
              Hire Hub
            </span>
          )}
          {expanded ? <IoChevronBackOutline size={16} /> : <IoChevronForwardOutline size={16} />}
        </button>

        <div className="my-1.5 border-t border-[#ECECE7]" />

        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
          {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                title={!expanded ? label : undefined}
                className={`group relative flex items-center ${expanded ? "px-3 gap-3 w-full" : "justify-center w-10 mx-auto"} h-10 rounded-xl text-[13px] transition-all no-underline shrink-0 ${active
                  ? "bg-[#0A0A0A] text-white font-semibold"
                  : "text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A]"
                  }`}
              >
                <Icon size={18} className="shrink-0" />
                {expanded ? (
                  <span className="truncate">{label}</span>
                ) : (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity fixed left-20 px-2.5 py-1 rounded-lg bg-[#0A0A0A] text-white text-[11.5px] whitespace-nowrap shadow-md z-50">
                    {label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="my-1.5 border-t border-[#ECECE7]" />

        <div className="flex flex-col gap-1 shrink-0">
          <button
            type="button"
            title={!expanded ? "Settings" : undefined}
            onClick={() => window.dispatchEvent(new CustomEvent("emp-open-modal", { detail: "settings" }))}
            className={`group relative flex items-center ${expanded ? "px-3 gap-3 w-full" : "justify-center w-10 mx-auto"} h-10 rounded-xl text-[13px] text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A] transition-colors cursor-pointer`}
          >
            <IoSettingsOutline size={18} className="shrink-0" />
            {expanded ? (
              <span className="truncate">Settings</span>
            ) : (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity fixed left-20 px-2.5 py-1 rounded-lg bg-[#0A0A0A] text-white text-[11.5px] whitespace-nowrap shadow-md z-50">
                Settings
              </span>
            )}
          </button>

          <button
            type="button"
            title={!expanded ? "Help" : undefined}
            onClick={() => window.dispatchEvent(new CustomEvent("emp-open-help"))}
            className={`group relative flex items-center ${expanded ? "px-3 gap-3 w-full" : "justify-center w-10 mx-auto"} h-10 rounded-xl text-[13px] text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A] transition-colors cursor-pointer`}
          >
            <IoHelpCircleOutline size={18} className="shrink-0" />
            {expanded ? (
              <span className="truncate">Help</span>
            ) : (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity fixed left-20 px-2.5 py-1 rounded-lg bg-[#0A0A0A] text-white text-[11.5px] whitespace-nowrap shadow-md z-50">
                Help
              </span>
            )}
          </button>

          <button
            type="button"
            title={!expanded ? "Logout" : undefined}
            onClick={handleLogout}
            className={`group relative flex items-center ${expanded ? "px-3 gap-3 w-full" : "justify-center w-10 mx-auto"} h-10 rounded-xl text-[13px] text-red-600 hover:bg-red-50 transition-colors cursor-pointer`}
          >
            <IoLogOutOutline size={18} className="shrink-0" />
            {expanded ? (
              <span className="truncate">Logout</span>
            ) : (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity fixed left-20 px-2.5 py-1 rounded-lg bg-[#0A0A0A] text-white text-[11.5px] whitespace-nowrap shadow-md z-50">
                Logout
              </span>
            )}
          </button>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
        className="md:hidden fixed top-4.5 left-4 z-50 w-10 h-10 rounded-xl border border-[#ECECE7] bg-white text-[#0A0A0A] flex items-center justify-center shadow-xs"
      >
        <IoMenuOutline size={20} />
      </button>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-60 bg-black/40" onClick={() => setMobileOpen(false)} />
      )}

      <div
        style={{ fontFamily: FONT_STACK }}
        className={`md:hidden fixed top-0 left-0 bottom-0 z-70 w-72 bg-white border-r border-[#ECECE7] flex flex-col justify-between p-4 transition-transform duration-200 ${mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-[#ECECE7]">
            <Link href="/employer/dashboard" onClick={() => setMobileOpen(false)}>
              <Image src={Logo} alt="Jobs Abroad" height={30} className="h-7.5 w-auto object-contain" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="w-8 h-8 rounded-lg border border-[#ECECE7] flex items-center justify-center text-[#0A0A0A]"
            >
              <IoCloseOutline size={18} />
            </button>
          </div>

          <nav className="flex flex-col gap-1.5 mt-4">
            {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-colors no-underline ${active ? "bg-[#0A0A0A] text-white font-semibold" : "text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A]"
                    }`}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-[#ECECE7] space-y-1.5">
          <button
            type="button"
            onClick={() => { setMobileOpen(false); window.dispatchEvent(new CustomEvent("emp-open-modal", { detail: "settings" })); }}
            className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl text-[13.5px] text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A]"
          >
            <IoSettingsOutline size={18} />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => { setMobileOpen(false); window.dispatchEvent(new CustomEvent("emp-open-help")); }}
            className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl text-[13.5px] text-[#4A4A48] hover:bg-[#FCFCFA] hover:text-[#0A0A0A]"
          >
            <IoHelpCircleOutline size={18} />
            <span>Help</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl text-[13.5px] text-red-600 hover:bg-red-50"
          >
            <IoLogOutOutline size={18} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </>
  );
}

export function useSidebarPad() {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sync = () => setExpanded(localStorage.getItem("empSidebarExpanded") === "true");
    sync();
    const onToggle = (e) => setExpanded(Boolean(e.detail));
    window.addEventListener("emp-sidebar-toggle", onToggle);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("emp-sidebar-toggle", onToggle);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Collapsed: left-4/lg:left-6 (16px/24px) + w-14 (56px) = 72px / 80px
  // Expanded:  left-4/lg:left-6 (16px/24px) + w-56 (224px) = 240px / 248px
  return `transition-[padding] duration-200 ${expanded ? "md:pl-[240px] lg:pl-[248px]" : "md:pl-[72px] lg:pl-20"
    }`;
}

export function SidebarMain({ children, className = "" }) {
  const pad = useSidebarPad();
  return <main className={`${pad} ${className}`}>{children}</main>;
}