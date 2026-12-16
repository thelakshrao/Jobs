import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

export async function fetchOpenJobs() {
    const snap = await getDocs(query(collection(db, "jobs"), where("status", "==", "Open")));
    const today = new Date().toISOString().split("T")[0];
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((job) => !job.applicationDeadline || job.applicationDeadline >= today);
}

export async function fetchSavedJobIds(uid) {
    const snap = await getDocs(query(collection(db, "savedJobs"), where("applicantUid", "==", uid)));
    return snap.docs.map((d) => d.data().jobId);
}