import DashNavbar from "@/dashboardComponents/DashNavbar";
import DashPolicyStrip from "@/dashboardComponents/Dashpolicystrip";

export default function DashboardLayout({ children }) {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#FAFAF7] text-black"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      {/* Unified Two-Tier Top Header */}
      <DashNavbar />

      {/* Main Page Content */}
      <div className="flex-1 min-w-0">
        {children}
      </div>

      {/* Bottom Policy Strip */}
      <div className="relative z-10 mt-auto">
        <DashPolicyStrip />
      </div>
    </div>
  );
}