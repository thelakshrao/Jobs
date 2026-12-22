"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import DashboardNavbar from "@/employerComponets/DashboardNavbar";
import EmployerSidebar from "@/employerComponets/EmployerSidebar";
import PostedJobs from "@/employerComponets/PostedJobs";
import EmployerFooterLinks from "@/employerComponets/EmployerFooterLinks";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function EmployerDashboard() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [emp, setEmp] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(localStorage.getItem("empSidebarExpanded") === "true");
    const onToggle = (e) => setExpanded(Boolean(e.detail));
    window.addEventListener("emp-sidebar-toggle", onToggle);

    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) return router.replace("/employer/onboarding");
      try {
        const res = await api("/api/employer/me");
        if (!res?.exists) return router.replace("/employer/onboarding");
        setEmp(res.employer);
        sessionStorage.removeItem("empLoggedOut");
        setChecking(false);
      } catch {
        router.replace("/employer/onboarding");
      }
    });

    return () => {
      window.removeEventListener("emp-sidebar-toggle", onToggle);
      unsub();
    };
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#0A0A0A] flex flex-col" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <DashboardNavbar />
      <EmployerSidebar />
      <main className={`${expanded ? "md:pl-64" : "md:pl-24"} flex-1 transition-all duration-200`}>
        <div className="px-4 sm:px-8 pt-5 pb-2">
          <h1 className="text-2xl sm:text-[32px] font-semibold text-[#0A0A0A] tracking-tight leading-tight">
            {greeting()}, {emp?.first_name || emp?.firstName || "Employer"}
          </h1>
          <p className="text-[14px] text-[#4A4A48] mt-1">
            Stay on top of your job postings, monitor applicants, and track hiring status.
          </p>
        </div>
        <PostedJobs />
        <EmployerFooterLinks />
      </main>
    </div>
  );
}