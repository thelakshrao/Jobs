"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Briefcase } from "lucide-react";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/apiClient";
import { fetchOpenJobs, fetchSavedJobIds } from "@/lib/jobData";
import JobsSplitView, { EmptyState } from "@/dashboardComponents/jobs/JobsSplitView";
import { Spinner } from "@/dashboardComponents/ui";

const has = (value, term) => value?.toLowerCase().includes(term.toLowerCase());

export default function JobsContent() {
  const params = useSearchParams();
  const preselectedId = params.get("jobId");
  const fromUrl = () => ({
    keyword: params.get("q") || params.get("search") || "",
    location: params.get("location") || "",
    jobType: params.get("jobType") || "",
    workType: params.get("workType") || "",
    department: params.get("department") || "",
  });

  const [jobs, setJobs] = useState([]);
  const [criteria, setCriteria] = useState(fromUrl);
  const [selectedId, setSelectedId] = useState(preselectedId);
  const [userData, setUserData] = useState(null);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOpenJobs().then(setJobs).catch(console.error).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setCriteria(fromUrl());
    setSelectedId(preselectedId);
  }, [params]);

  useEffect(() => {
    const onSearch = ({ detail: { title = "", location = "" } = {} }) => {
      setCriteria({ keyword: title, location });
      setSelectedId(null);
    };
    window.addEventListener("jobSearch", onSearch);
    return () => window.removeEventListener("jobSearch", onSearch);
  }, []);

  useEffect(
    () =>
      auth.onAuthStateChanged(async (user) => {
        if (!user) return;
        try {
          const [ids, me] = await Promise.all([
            fetchSavedJobIds(),
            api("/api/me"),
          ]);
          setSaved(ids);
          const profile = me?.user || me?.profile || me;
          if (profile) setUserData(profile);
        } catch (err) {
          console.error(err);
        }
      }),
    []
  );

  const items = useMemo(() => {
    const { keyword, location, jobType, workType, department } = criteria;
    return jobs
      .filter(
        (job) =>
          (!keyword || has(job.title, keyword) || has(job.companyName, keyword)) &&
          (!location || has(job.location, location) || has(job.targetCountry, location)) &&
          (!jobType || (job.jobType || job.type) === jobType) &&
          (!workType || job.workType === workType) &&
          (!department || job.department === department)
      )
      .map((job) => ({ job }));
  }, [jobs, criteria]);

  if (loading) return <Spinner />;

  return (
    <JobsSplitView
      tab="all"
      items={items}
      empty={<EmptyState icon={Briefcase} title="NO JOBS FOUND" text="TRY DIFFERENT KEYWORDS OR LOCATION" />}
      selectedId={selectedId}
      onSelect={setSelectedId}
      saved={saved}
      setSaved={setSaved}
      userData={userData}
      openId={preselectedId}
      resetKey={criteria}
    />
  );
}