import DashboardNavbar from "@/employerComponets/DashboardNavbar";
import EmployerSidebar from "@/employerComponets/EmployerSidebar";
import CreateJob from "@/employerComponets/Createjob";

export default async function CreateJobPage({ searchParams }) {
  const params = await searchParams;
  const draftId = params?.draftId || null;
  const initialTrack = params?.track || null;

  return (
    <>
      <EmployerSidebar />
      <DashboardNavbar />
      <main className="md:pl-64 pt-14 min-h-screen bg-[#FCFCFA]">
        <CreateJob draftId={draftId} initialTrack={initialTrack} />
      </main>
    </>
  );
}