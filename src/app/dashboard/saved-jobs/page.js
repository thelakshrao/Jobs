"use client";

import { Suspense } from "react";
import SavedJobsContent from "./SavedJobsContent";

export default function SavedJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64 bg-white">
          <div className="w-7 h-7 border-[3px] border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SavedJobsContent />
    </Suspense>
  );
}
