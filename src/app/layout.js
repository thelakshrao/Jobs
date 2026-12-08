import { Suspense } from "react";
import DashNavbar from "@/dashboardComponents/DashNavbar";

export default function DashboardLayout({ children }) {
  return (
    <>
      <Suspense fallback={<div className="h-16 bg-white border-b border-[#EFEFEA]" />}>
        <DashNavbar />
      </Suspense>
      {children}
    </>
  );
}