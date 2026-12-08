import DashNavbar from "@/dashboardComponents/DashNavbar";

export default function DashboardLayout({ children }) {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-black"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <DashNavbar />

      <div className="flex-1 min-w-0">
        {children}
      </div>
    </div>
  );
}