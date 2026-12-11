import { collection, doc, getDocs, limit, query, setDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { norm } from "@/lib/skills";

let skillsP, companiesP;

export const loadCommunitySkills = () =>
(skillsP ||= getDocs(query(collection(db, "skillSuggestions"), where("approved", "==", true), limit(2000)))
    .then((s) => s.docs.map((d) => d.data()))
    .catch(() => ((skillsP = null), [])));

export const loadCompanies = () =>
(companiesP ||= getDocs(query(collection(db, "companies"), limit(500)))
    .then((s) => [...new Set(s.docs.map((d) => d.data().company).filter(Boolean))])
    .catch(() => ((companiesP = null), [])));

export const submitSkill = (name, group, uid) =>
    setDoc(doc(db, "skillSuggestions", norm(name)), {
        name, group, approved: false, createdBy: uid || "", createdAt: new Date().toISOString(),
    }).catch(() => { });