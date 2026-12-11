import { redirect } from "next/navigation";

export default async function LegacyCreateProjectRedirect({ searchParams }) {
  const params = await searchParams;
  const editId = params?.edit;
  redirect(
    editId
      ? `/employer/dashboard/create-job?draftId=${editId}&track=skilled`
      : "/employer/dashboard/create-job?track=skilled"
  );
}