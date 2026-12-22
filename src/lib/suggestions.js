import { api } from "@/lib/apiClient";
import { norm } from "@/lib/skills";

let skillsP, companiesP;

export const loadCommunitySkills = () =>
(skillsP ||= fetch("/api/suggestions?type=skills")
    .then((r) => (r.ok ? r.json() : { skills: [] }))
    .then((d) => (Array.isArray(d?.skills) ? d.skills : []))
    .catch(() => ((skillsP = null), [])));

export const loadCompanies = () =>
(companiesP ||= fetch("/api/suggestions?type=companies")
    .then((r) => (r.ok ? r.json() : { companies: [] }))
    .then((d) => [...new Set((d?.companies || []).filter(Boolean))])
    .catch(() => ((companiesP = null), [])));

export const submitSkill = (name, group) =>
    api("/api/suggestions", {
        method: "POST",
        body: JSON.stringify({
            id: norm(name),
            name,
            group,
        }),
    }).catch(() => { });