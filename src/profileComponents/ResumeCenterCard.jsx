"use client";

import { Fragment, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
    IoPencilOutline, IoCheckmarkOutline, IoLocationOutline, IoMailOutline,
    IoCallOutline, IoLogoLinkedin, IoLogoGithub, IoGlobeOutline, IoLogoTwitter,
    IoChatbubbleOutline, IoCloudUploadOutline, IoOpenOutline, IoTrashOutline,
    IoAddOutline, IoCameraOutline, IoAirplaneOutline, IoEarthOutline,
    IoEyeOffOutline, IoDocumentAttachOutline,
} from "react-icons/io5";
import {
    EXPERIENCE_OPTIONS, SALARY_OPTIONS, AVAILABILITY_OPTIONS, EDU_TYPE_GRADUATE,
    NativeSelect, StreamField, KeywordPicker, PhoneField, LocationField, RolePicker,
} from "./shared";
import { getStrength } from "./ProfileStrength";
import { uploadResumePdf } from "@/lib/cloudinary";
import { getSummary } from "@/lib/Computecompleteditems";
import { usePhotoUpload } from "@/hooks/Usephotoupload";
import { SKILL_GROUPS, norm, findSkill, displayName, groupOf, suggestSkills } from "@/lib/skills";
import { loadCommunitySkills, loadCompanies, submitSkill } from "@/lib/suggestions";

const BLUE = "#3B82F6";

const INPUT = "w-full rounded-xl px-3 py-2 text-sm bg-white border border-[#E5E5DF] outline-none focus:border-[#3B82F6]";
const PILL = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white text-[#333332] border border-[#EFEFEA] max-w-full";
const CHIP = "inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white text-[#141413] border border-[#EFEFEA] max-w-full break-words";
const BTN_LIGHT = "inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-white hover:bg-[#EFEFEA] text-[#141413] border border-[#EFEFEA] cursor-pointer disabled:opacity-50 shrink-0";
const BTN_DARK = "inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#141413] hover:opacity-90 cursor-pointer disabled:opacity-40";
const BTN_CANCEL = "px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#4A4A48] bg-white border border-[#E5E5DF] cursor-pointer";

const LINKS = [
    ["linkedin", IoLogoLinkedin, "LinkedIn"],
    ["github", IoLogoGithub, "GitHub"],
    ["portfolio", IoGlobeOutline, "Portfolio"],
    ["twitter", IoLogoTwitter, "Twitter"],
];

const HEADER_KEYS = ["name", "title", "email", "phone", "countryCode", "country", "state", "city", "linkedin", "github", "portfolio", "twitter", "photoURL"];

const BLANK = {
    exp: { title: "", company: "", location: "", startDate: "", endDate: "", current: false, description: "" },
    prj: { name: "", link: "", github: "", year: "", tech: "", isFreelance: false, description: "" },
    edu: { type: "", institution: "", stream: "", startYear: "", endYear: "", percentage: "" },
};

const MAX_SKILLS = 25;

const lines = (t = "") => t.split("\n").map((l) => l.replace(/^[•\-*]\s*/, "").trim()).filter(Boolean);
const url = (u) => (/^https?:\/\//.test(u) ? u : `https://${u}`);
const host = (u = "") => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const list = (v) => (Array.isArray(v) ? v : (v || "").split(",").map((s) => s.trim()).filter(Boolean));
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k] ?? ""]));
const sortDesc = (arr, key) =>
    arr.map((x, i) => ({ x, i })).sort((a, b) => String(key(b.x) || "").localeCompare(String(key(a.x) || "")));

const toMonth = (s = "") => {
    if (/^\d{4}-\d{2}$/.test(s)) return s;
    const d = new Date(`1 ${s}`);
    return isNaN(d) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const fmtMonth = (s = "") => {
    if (!/^\d{4}-\d{2}$/.test(s)) return s;
    const [y, m] = s.split("-");
    return new Date(+y, +m - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
};
const range = (a, b, cur) => [fmtMonth(a), cur ? "Present" : fmtMonth(b)].filter(Boolean).join(" – ");
const grade = (v) => {
    const s = String(v ?? "").trim();
    if (!s) return "";
    const n = parseFloat(s);
    return !isNaN(n) && n <= 10 && !s.includes("%") ? `CGPA ${s} / 10` : `${s.replace("%", "")}%`;
};

const kb = (b) => (b ? (b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`) : "PDF document");

const IconBtn = ({ Icon, label, onClick, danger }) => (
    <button
        type="button" aria-label={label} title={label} onClick={onClick}
        className={`w-7 h-7 rounded-full bg-white border border-[#EFEFEA] hover:bg-[#EFEFEA] flex items-center justify-center cursor-pointer shrink-0 ${danger ? "text-red-600" : "text-[#4A4A48] hover:text-[#141413]"}`}
    >
        <Icon size={12} />
    </button>
);

const Note = ({ children }) => (
    <p className="text-[12.5px] leading-relaxed text-[#6B7280] bg-white border border-dashed border-[#E5E5DF] rounded-2xl px-4 py-3 break-words">{children}</p>
);

const FormBox = ({ children }) => (
    <div className="rounded-2xl p-4 sm:p-5 bg-white border border-[#E5E5DF] flex flex-col gap-3 min-w-0">{children}</div>
);

const Check = ({ checked, onChange, children }) => (
    <label className="flex items-center gap-2 text-xs font-semibold text-[#141413] cursor-pointer w-fit">
        <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="accent-black w-4 h-4" />
        {children}
    </label>
);

function Fields({ d, set, fields }) {
    return fields.map(([k, label, o = {}]) => (
        <label key={k} className={`block min-w-0 ${o.span || ""}`}>
            <span className="block text-xs font-semibold text-[#4A4A48] mb-1">{label}</span>
            {o.rows ? (
                <textarea rows={o.rows} maxLength={o.max} value={d[k] || ""} placeholder={o.ph} onChange={(e) => set(k, e.target.value)} className={`${INPUT} resize-none`} />
            ) : (
                <input type={o.type || "text"} maxLength={o.max} disabled={o.off} value={d[k] || ""} placeholder={o.ph} onChange={(e) => set(k, e.target.value)} className={INPUT} />
            )}
            {o.max && <span className="block text-right text-[11px] text-[#6B7280] mt-0.5">{(d[k] || "").length} / {o.max}</span>}
        </label>
    ));
}

// Input with a suggestion list underneath. items: [{ label, hint }]. The list sits in the
// page flow (not floating), so the card's rounded overflow never clips it.
function Suggest({ value, set, items, onPick, ph, label, onEnter, onOpen, after }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="min-w-0 flex-1">
            <div className="flex gap-2">
                <input
                    value={value} aria-label={label} placeholder={ph} autoComplete="off"
                    onFocus={() => { setOpen(true); onOpen?.(); }}
                    onBlur={() => setOpen(false)}
                    onChange={(e) => { set(e.target.value); setOpen(true); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter?.(); } }}
                    className={`${INPUT} flex-1 min-w-0`}
                />
                {after}
            </div>
            {open && items.length > 0 && (
                <ul className="mt-1 max-h-56 overflow-auto rounded-xl bg-white border border-[#E5E5DF] py-1">
                    {items.map((it) => (
                        <li key={it.label}>
                            <button
                                type="button"
                                onMouseDown={(e) => { e.preventDefault(); onPick(it); setOpen(false); }}
                                className="w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-[13px] text-[#141413] hover:bg-[#F2F2EC] cursor-pointer"
                            >
                                <span className="truncate">{it.label}</span>
                                {it.hint && <span className="text-[11px] text-[#6B7280] shrink-0">{it.hint}</span>}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function Clamp({ text }) {
    const [more, setMore] = useState(false);
    return (
        <div className="min-w-0">
            <p className={`text-[13px] leading-relaxed text-[#333332] break-words ${more ? "" : "line-clamp-3"}`}>{text}</p>
            {text.length > 150 && (
                <button type="button" onClick={() => setMore(!more)} className="mt-1 text-[11.5px] font-semibold text-[#3B82F6] hover:underline cursor-pointer">
                    {more ? "Show less" : "Read more"}
                </button>
            )}
        </div>
    );
}

function useList(items, setItems, field, save, blank, req) {
    const [idx, setIdx] = useState(null);
    const [draft, setDraft] = useState({});
    const fix = (x) => ("startDate" in x ? { ...x, startDate: toMonth(x.startDate), endDate: toMonth(x.endDate) } : x);
    const open = (i) => { setDraft(fix(i === "new" ? blank : items[i])); setIdx(i); };
    const close = () => { setIdx(null); setDraft({}); };
    const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
    const ok = req.every((k) => String(draft[k] || "").trim());
    const commit = async (extra) => {
        const next = idx === "new" ? [...items, draft] : items.map((x, k) => (k === idx ? draft : x));
        if (!(await save({ [field]: next, ...extra }))) return false;
        setItems(next);
        close();
        return true;
    };
    const remove = async (i, what) => {
        if (!window.confirm(`Delete this ${what}? This can't be undone.`)) return;
        const next = items.filter((_, k) => k !== i);
        if (await save({ [field]: next })) setItems(next);
    };
    return { idx, draft, set, open, close, ok, commit, remove };
}

export default function ResumeCenterCard({
    uid, profileUid, isOwner, isEmployerVisitor, profile, setProfile, about, setAbout,
    experiences, setExperiences, educations, setEducations, projects, setProjects,
    onResumeChange, onAuthRequired, completedItems = {}, onOpenProfileStrength,
}) {
    const router = useRouter();
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");
    const [revealed, setRevealed] = useState(false);
    const [hd, setHd] = useState({});
    const [pd, setPd] = useState({});
    const [lang, setLang] = useState("");
    const [skill, setSkill] = useState("");
    const [pending, setPending] = useState(null); // a skill we don't know yet: { name, group, newGroup }
    const [community, setCommunity] = useState([]); // approved skills added by other people
    const [companies, setCompanies] = useState([]);
    const [uploading, setUploading] = useState(false);
    const fileRef = useRef(null);
    const photoRef = useRef(null);
    const photo = usePhotoUpload(setHd);

    const save = async (payload) => {
        if (!isOwner || !uid) return false;
        setSaving(true);
        setErr("");
        try {
            await setDoc(doc(db, "users", uid), payload, { merge: true });
            return true;
        } catch {
            setErr("Couldn't save your changes. Check your connection and try again.");
            return false;
        } finally {
            setSaving(false);
        }
    };
    const setH = (k, v) => setHd((d) => ({ ...d, [k]: v }));
    const setP = (k, v) => setPd((d) => ({ ...d, [k]: v }));

    const exp = useList(experiences, setExperiences, "experiences", save, BLANK.exp, ["title", "company"]);
    const prj = useList(projects, setProjects, "projects", save, BLANK.prj, ["name"]);
    const edu = useList(educations, setEducations, "educations", save, BLANK.edu, ["type", "institution"]);

    const summary = getSummary(about, profile);
    const place = [profile.city, profile.state, profile.country].filter(Boolean).join(", ") || profile.location || "";
    const resume = profile.resume || (profile.resumeURL && { url: profile.resumeURL, name: "Resume.pdf" }) || null;
    const skills = about.skills || [];
    const custom = about.customSkills || {};
    const langs = list(about.languages);
    const roles = about.lookingForRoles || [];
    const showPhoto = profile.photoURL && (isOwner || profile.showPhotoToRecruiters !== false);
    const strength = getStrength(completedItems);
    const len = (pd.description || "").trim().length;
    const order = [...new Set([...SKILL_GROUPS, ...Object.values(custom), "Other"])];
    const groups = order.map((g) => [g, skills.filter((s) => groupOf(s, custom) === g)]).filter(([, l]) => l.length);
    const flat = groups.length === 1 && groups[0][0] === "Other";

    // Suggestions: skills (library + approved community skills) and companies (public `companies` collection)
    const skillItems = suggestSkills(skill, community, 8, skills.map(norm))
        .map((s) => ({ label: s.name, hint: s.group, group: s.group, community: s.community }));
    const cq = (exp.draft.company || "").toLowerCase().trim();
    const companyItems = !cq ? [] : companies
        .filter((c) => c.toLowerCase().includes(cq) && c.toLowerCase() !== cq)
        .slice(0, 6).map((c) => ({ label: c }));

    const salary = about.expectedSalary && (isOwner || !about.hideSalaryOnPublic)
        ? about.expectedSalary + (isOwner && about.hideSalaryOnPublic ? " (hidden from recruiters)" : "")
        : "";
    const facts = [
        ["Experience", about.isFresher ? "Fresher" : about.experience || about.freelanceExperience],
        ["Availability", about.availability],
        ["Work mode", about.jobPreferences],
        ["Expected salary", salary],
        ["Preferred countries", profile.preferredCountries],
        ["Relocation", profile.openToRelocate && "Open to relocate"],
        ["Passport", profile.hasPassport && "Ready"],
        ["Languages", langs.join(", ")],
    ].filter(([, v]) => v);

    const chips = [
        [IoEarthOutline, profile.preferredCountries && `Preferred: ${profile.preferredCountries}`],
        [IoAirplaneOutline, profile.openToRelocate && "Open to relocate"],
        [IoDocumentAttachOutline, profile.hasPassport && "Passport ready"],
    ].filter(([, t]) => t);

    const openHeader = () => {
        setHd({ ...pick(profile, HEADER_KEYS), openToWork: !!profile.openToWork, showPhotoToRecruiters: profile.showPhotoToRecruiters !== false });
        setEditing("header");
    };
    const saveHeader = async () => {
        const title = (hd.title || "").trim();
        const next = {
            ...pick(hd, HEADER_KEYS),
            title,
            openToWork: !!hd.openToWork,
            showPhotoToRecruiters: hd.showPhotoToRecruiters !== false,
            location: [hd.city, hd.state, hd.country].filter(Boolean).join(", "),
        };
        const nextAbout = title && about.targetRole !== title ? { ...about, targetRole: title, currentRole: title } : about;
        if (!(await save({ ...next, ...(nextAbout !== about && { about: nextAbout }) }))) return;
        setProfile((p) => ({ ...p, ...next }));
        setAbout(nextAbout);
        setEditing(null);
    };

    const openAbout = (section) => {
        setPd({
            ...about,
            description: summary,
            preferredCountries: profile.preferredCountries || "",
            openToRelocate: !!profile.openToRelocate,
            hasPassport: !!profile.hasPassport,
        });
        setEditing(section);
    };
    const saveAbout = async () => {
        const { preferredCountries, openToRelocate, hasPassport, ...a } = pd;
        const extra = { preferredCountries, openToRelocate: !!openToRelocate, hasPassport: !!hasPassport };
        if (!(await save({ about: a, bio: a.description || "", ...extra }))) return;
        setAbout(a);
        setProfile((p) => ({ ...p, bio: a.description || "", ...extra }));
        setEditing(null);
    };
    const addLang = () => {
        const t = lang.trim();
        if (t) setP("languages", [...new Set([...list(pd.languages), t])]);
        setLang("");
    };

    // ── skills ──
    const saveSkills = async (next, own) => {
        const nextAbout = { ...about, skills: next, ...(own && { customSkills: { ...custom, [own.name]: own.group } }) };
        if (await save({ about: nextAbout })) setAbout(nextAbout);
    };
    const addSkill = (name, own) => {
        setSkill("");
        setPending(null);
        if (skills.some((s) => norm(s) === norm(name))) return;
        if (skills.length >= MAX_SKILLS) return setErr(`You can add up to ${MAX_SKILLS} skills.`);
        saveSkills([...skills, name], own);
    };
    // Enter / Add button: known skill → add it (with the proper spelling); unknown → ask for a category
    const submitSkillText = () => {
        const t = skill.trim();
        if (!t) return;
        const known = findSkill(t, community);
        if (known) addSkill(known.name, known.community || !known.keys ? { name: known.name, group: known.group } : undefined);
        else setPending({ name: t, group: "Other", newGroup: "" });
    };
    const confirmPending = () => {
        const group = (pending.group === "__new" ? pending.newGroup : pending.group).trim() || "Other";
        submitSkill(pending.name, group, uid); // goes to the review list for everyone else
        addSkill(pending.name, { name: pending.name, group });
    };
    const toggleFresher = async () => {
        const next = { ...about, isFresher: !about.isFresher };
        if (await save({ about: next })) setAbout(next);
    };

    const onPdf = async (file) => {
        if (!file) return;
        if (file.type !== "application/pdf") return setErr("Only PDF files are supported.");
        if (file.size > 5 * 1048576) return setErr("The PDF must be under 5 MB.");
        setUploading(true);
        setErr("");
        try {
            const r = await uploadResumePdf(file);
            if (await save({ resume: r, resumeURL: r.url })) {
                setProfile((p) => ({ ...p, resume: r, resumeURL: r.url }));
                onResumeChange?.(r.url);
            }
        } catch {
            setErr("Upload failed. Try again.");
        } finally {
            setUploading(false);
        }
    };
    const removePdf = async () => {
        if (!window.confirm("Remove your uploaded resume?")) return;
        if (await save({ resume: null, resumeURL: "" })) {
            setProfile((p) => ({ ...p, resume: null, resumeURL: "" }));
            onResumeChange?.("");
        }
    };

    const openResume = () => !onAuthRequired?.() && window.open(resume.url, "_blank", "noopener");
    const message = () => !onAuthRequired?.() && router.push(`/employer/messages?applicant=${profileUid}`);

    const buttons = (onSave, onCancel, disabled) => (
        <div className="flex gap-2 pt-1">
            <button type="button" onClick={onSave} disabled={saving || disabled} className={BTN_DARK}>
                <IoCheckmarkOutline size={14} /> {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={onCancel} className={BTN_CANCEL}>Cancel</button>
        </div>
    );
    const tools = (l, i, what) => isOwner && (
        <div className="flex gap-1 shrink-0">
            <IconBtn Icon={IoPencilOutline} label={`Edit ${what}`} onClick={() => l.open(i)} />
            <IconBtn Icon={IoTrashOutline} label={`Delete ${what}`} danger onClick={() => l.remove(i, what)} />
        </div>
    );
    const addBtn = (l) => isOwner && l.idx === null && (
        <button type="button" onClick={() => l.open("new")} className={BTN_LIGHT}><IoAddOutline size={13} /> Add</button>
    );
    const pencil = (label, onClick, show = true) => isOwner && show && <IconBtn Icon={IoPencilOutline} label={label} onClick={onClick} />;

    const sections = [
        {
            id: "about", title: "Professional summary", has: !!summary,
            action: pencil("Edit summary", () => openAbout("summary"), editing !== "summary"),
            body: editing === "summary" ? (
                <FormBox>
                    <label className="block">
                        <span className="flex justify-between text-xs font-semibold text-[#4A4A48] mb-1">
                            Summary
                            <span className={len < 200 ? "text-[#6B7280]" : len > 450 ? "text-amber-600" : "text-[#166534]"}>{len} / 500</span>
                        </span>
                        <textarea rows={5} maxLength={500} value={pd.description || ""} onChange={(e) => setP("description", e.target.value)}
                            placeholder="Who you are, your strongest skills, what you've built, and the role you want." className={`${INPUT} resize-none`} />
                    </label>
                    {len < 200 && <p className="text-xs text-[#6B7280]">Add {200 - len} more characters to save. Recruiters read this first.</p>}
                    {buttons(saveAbout, () => setEditing(null), len < 200)}
                </FormBox>
            ) : summary ? (
                <p className="text-[13.5px] leading-relaxed text-[#333332] whitespace-pre-line break-words">{summary}</p>
            ) : (
                <Note>No summary yet. Write 200–500 characters about your skills and the role you want. Recruiters can't see this section until you add it.</Note>
            ),
        },

        {
            id: "experience", title: "Work experience", has: experiences.length > 0,
            hint: "Jobs and internships. Add client websites under Projects.",
            action: addBtn(exp),
            body: (
                <>
                    {exp.idx !== null && (
                        <FormBox>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <Fields d={exp.draft} set={exp.set} fields={[["title", "Role / internship title"]]} />
                                <div className="min-w-0">
                                    <span className="block text-xs font-semibold text-[#4A4A48] mb-1">Company</span>
                                    <Suggest
                                        value={exp.draft.company || ""} set={(v) => exp.set("company", v)} label="Company"
                                        items={companyItems} onPick={(it) => exp.set("company", it.label)}
                                        onOpen={() => loadCompanies().then(setCompanies)} ph="Start typing a company name"
                                    />
                                </div>
                                <Fields d={exp.draft} set={exp.set} fields={[
                                    ["location", "Location (optional)"],
                                    ["startDate", "Start month", { type: "month" }],
                                    ["endDate", "End month", { type: "month", off: exp.draft.current }],
                                ]} />
                            </div>
                            <Check checked={exp.draft.current} onChange={(v) => { exp.set("current", v); if (v) exp.set("endDate", ""); }}>I currently work here</Check>
                            <Fields d={exp.draft} set={exp.set} fields={[["description", "What you did", { rows: 4, max: 600, ph: "One achievement per line" }]]} />
                            {buttons(
                                async () => {
                                    if (await exp.commit({ about: { ...about, isFresher: false } })) setAbout((a) => ({ ...a, isFresher: false }));
                                },
                                exp.close, !exp.ok
                            )}
                        </FormBox>
                    )}
                    {experiences.length > 0 ? (
                        <div className="flex flex-col gap-5 min-w-0">
                            {sortDesc(experiences, (x) => toMonth(x.startDate)).map(({ x, i }) => (
                                <div key={i} className="min-w-0">
                                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[14px] font-bold text-[#141413] break-words">
                                                {x.title}{x.company && <span className="font-medium text-[#4A4A48]"> · {x.company}</span>}
                                            </p>
                                            {x.location && <p className="text-xs text-[#6B7280] break-words">{x.location}</p>}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[12.5px] font-bold text-[#141413] whitespace-nowrap">{range(x.startDate, x.endDate, x.current)}</span>
                                            {tools(exp, i, "experience")}
                                        </div>
                                    </div>
                                    {lines(x.description).length > 0 && (
                                        <ul className="mt-1.5 list-disc pl-5 space-y-1 text-[13px] leading-relaxed text-[#333332] break-words">
                                            {lines(x.description).map((b, k) => <li key={k}>{b}</li>)}
                                        </ul>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : exp.idx === null && (
                        <Note>
                            {about.isFresher
                                ? "You're listed as a fresher. Recruiters see no work-experience section until you add a job, internship or freelance work."
                                : "No work experience yet. Recruiters can't see this section until you add a job, internship or freelance work."}{" "}
                            <button type="button" onClick={toggleFresher} className="font-semibold text-[#3B82F6] hover:underline cursor-pointer">
                                {about.isFresher ? "Not a fresher?" : "I'm a fresher"}
                            </button>
                        </Note>
                    )}
                </>
            ),
        },

        {
            id: "projects", title: "Projects", has: projects.length > 0,
            hint: "Personal builds and live client websites.",
            action: addBtn(prj),
            body: (
                <>
                    {prj.idx !== null && (
                        <FormBox>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <Fields d={prj.draft} set={prj.set} fields={[
                                    ["name", "Project name"], ["year", "Year", { ph: "2026" }],
                                    ["link", "Live site", { ph: "smartkidsedu.co.in" }], ["github", "GitHub repo", { ph: "github.com/you/project" }],
                                    ["tech", "Tech stack", { ph: "React, Firebase, Tailwind", span: "sm:col-span-2" }],
                                ]} />
                            </div>
                            <Check checked={prj.draft.isFreelance} onChange={(v) => prj.set("isFreelance", v)}>Freelance / client work</Check>
                            <Fields d={prj.draft} set={prj.set} fields={[["description", "What you built and the result", { rows: 4, max: 300 }]]} />
                            {buttons(() => prj.commit(), prj.close, !prj.ok)}
                        </FormBox>
                    )}
                    {projects.length > 0 ? (
                        <div className={`grid grid-cols-1 gap-4 min-w-0 ${projects.length > 1 ? "md:grid-cols-2" : ""}`}>
                            {sortDesc(projects, (p) => p.year).map(({ x: p, i }) => (
                                <div key={i} className="min-w-0 rounded-2xl p-4 bg-white border border-[#EFEFEA] flex flex-col gap-2.5">
                                    <div className="flex items-start justify-between gap-2 min-w-0">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[14px] font-bold text-[#141413] flex items-center gap-2 flex-wrap break-words">
                                                <span className="break-words min-w-0">{p.name}</span>
                                                {p.isFreelance && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] shrink-0">Freelance</span>}
                                            </p>
                                            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-medium text-[#3B82F6]">
                                                {[[p.link, IoOpenOutline, host(p.link)], [p.github, IoLogoGithub, "Code"]].map(([u, Icon, t]) => u && (
                                                    <a key={t} href={url(u)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline break-all min-w-0"><Icon size={11} className="shrink-0" />{t}</a>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {p.year && <span className="text-[11.5px] font-bold text-[#4A4A48]">{p.year}</span>}
                                            {tools(prj, i, "project")}
                                        </div>
                                    </div>
                                    {p.description && <Clamp text={lines(p.description).join(" • ")} />}
                                    {list(p.tech).length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {list(p.tech).map((t) => <span key={t} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] break-words">{t}</span>)}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : prj.idx === null && (
                        <Note>No projects yet. Recruiters can't see this section until you add one. Include live client sites and personal builds.</Note>
                    )}
                </>
            ),
        },

        {
            id: "skills", title: "Skills", has: skills.length > 0,
            action: pencil("Edit skills", () => setEditing("skills"), editing !== "skills"),
            body: (
                <>
                    {editing === "skills" && (
                        <div className="mb-3 flex flex-col gap-2">
                            <Suggest
                                value={skill} set={(v) => { setSkill(v); setPending(null); }} label="New skill"
                                ph="Type a skill, e.g. Welding, Nursing, React, Driving"
                                items={skillItems}
                                onPick={(it) => addSkill(it.label, it.community ? { name: it.label, group: it.group } : undefined)}
                                onEnter={submitSkillText}
                                onOpen={() => loadCommunitySkills().then(setCommunity)}
                                after={<>
                                    <button type="button" onClick={submitSkillText} className={BTN_DARK}>Add</button>
                                    <button type="button" onClick={() => { setEditing(null); setSkill(""); setPending(null); }} className={BTN_CANCEL}>Done</button>
                                </>}
                            />
                            {pending && (
                                <FormBox>
                                    <p className="text-xs text-[#4A4A48] break-words">
                                        <b className="text-[#141413]">{pending.name}</b> isn't in our list yet. Choose where it belongs and we'll add it to your profile.
                                    </p>
                                    <select
                                        value={pending.group} aria-label="Skill category" className={INPUT}
                                        onChange={(e) => setPending({ ...pending, group: e.target.value })}
                                    >
                                        {[...SKILL_GROUPS, "Other"].map((g) => <option key={g} value={g}>{g}</option>)}
                                        <option value="__new">+ Create a new category…</option>
                                    </select>
                                    {pending.group === "__new" && (
                                        <input
                                            value={pending.newGroup} maxLength={40} placeholder="New category name" aria-label="New category name"
                                            onChange={(e) => setPending({ ...pending, newGroup: e.target.value })} className={INPUT}
                                        />
                                    )}
                                    <div className="flex gap-2">
                                        <button type="button" disabled={saving || (pending.group === "__new" && !pending.newGroup.trim())} onClick={confirmPending} className={BTN_DARK}>
                                            <IoCheckmarkOutline size={14} /> Add skill
                                        </button>
                                        <button type="button" onClick={() => setPending(null)} className={BTN_CANCEL}>Cancel</button>
                                    </div>
                                </FormBox>
                            )}
                        </div>
                    )}
                    {skills.length > 0 ? (
                        <div className="flex flex-col gap-2.5 min-w-0">
                            {groups.map(([g, items]) => (
                                <div key={g} className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-3 min-w-0">
                                    {!flat && <span className="sm:w-36 shrink-0 text-xs font-semibold text-[#6B7280] sm:pt-1">{g}</span>}
                                    <div className="flex flex-wrap gap-1.5 min-w-0">
                                        {items.map((s) => (
                                            <span key={s} className={CHIP}>
                                                <span className="break-words">{displayName(s)}</span>
                                                {editing === "skills" && (
                                                    <button type="button" aria-label={`Remove ${displayName(s)}`} onClick={() => saveSkills(skills.filter((x) => x !== s))} className="text-red-600 font-bold cursor-pointer shrink-0">×</button>
                                                )}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : editing !== "skills" && <Note>No skills yet. Add at least 3 so recruiters can find you.</Note>}
                </>
            ),
        },

        {
            id: "education", title: "Education", has: educations.length > 0,
            action: addBtn(edu),
            body: (
                <>
                    {edu.idx !== null && (
                        <FormBox>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <NativeSelect label="Degree / level" value={edu.draft.type || ""} onChange={(e) => edu.set("type", e.target.value)} options={EDU_TYPE_GRADUATE} />
                                <Fields d={edu.draft} set={edu.set} fields={[["institution", "School / university"]]} />
                            </div>
                            <StreamField label="Stream / branch" value={edu.draft.stream || ""} onChange={(v) => edu.set("stream", v)} />
                            <div className="grid grid-cols-3 gap-3">
                                <Fields d={edu.draft} set={edu.set} fields={[["startYear", "Start year"], ["endYear", "End year"], ["percentage", "CGPA or %"]]} />
                            </div>
                            {buttons(() => edu.commit(), edu.close, !edu.ok)}
                        </FormBox>
                    )}
                    {educations.length > 0 ? (
                        <div className="flex flex-col gap-4 min-w-0">
                            {sortDesc(educations, (x) => x.endYear).map(({ x, i }) => (
                                <div key={i} className="flex items-start justify-between gap-3 min-w-0">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[14px] font-bold text-[#141413] break-words">{x.type}{x.stream && ` in ${x.stream}`}</p>
                                        <p className="text-[13px] text-[#4A4A48] mt-0.5 break-words">{x.institution}</p>
                                    </div>
                                    <div className="flex items-start gap-2 shrink-0 text-right">
                                        <div>
                                            {(x.startYear || x.endYear) && <p className="text-[12.5px] font-bold text-[#141413] whitespace-nowrap">{[x.startYear, x.endYear].filter(Boolean).join(" – ")}</p>}
                                            {grade(x.percentage) && <p className="text-[12px] font-semibold text-[#4A4A48]">{grade(x.percentage)}</p>}
                                        </div>
                                        {tools(edu, i, "education")}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : edu.idx === null && (
                        <Note>No education yet. Recruiters can't see this section until you add a degree or school.</Note>
                    )}
                </>
            ),
        },

        {
            id: "desiredRoles", title: "Job preferences", has: facts.length > 0 || roles.length > 0,
            hint: "Availability, salary, work mode and where you want to work.",
            action: pencil("Edit preferences", () => openAbout("prefs"), editing !== "prefs"),
            body: editing === "prefs" ? (
                <FormBox>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <NativeSelect label="Experience" value={pd.experience || ""} onChange={(e) => setP("experience", e.target.value)} options={EXPERIENCE_OPTIONS} />
                        <NativeSelect label="Availability" value={pd.availability || ""} onChange={(e) => setP("availability", e.target.value)} options={AVAILABILITY_OPTIONS} />
                        <div>
                            <NativeSelect label="Expected salary" value={pd.expectedSalary || ""} onChange={(e) => setP("expectedSalary", e.target.value)} options={SALARY_OPTIONS} />
                            <div className="mt-2"><Check checked={pd.hideSalaryOnPublic} onChange={(v) => setP("hideSalaryOnPublic", v)}>Hide salary from recruiters until I apply</Check></div>
                        </div>
                        <Fields d={pd} set={setP} fields={[["preferredCountries", "Preferred countries", { ph: "e.g. Germany, UAE, Canada" }]]} />
                    </div>
                    <div>
                        <span className="block text-xs font-semibold text-[#4A4A48] mb-1">Languages</span>
                        <input value={lang} placeholder="Add a language and press Enter" onChange={(e) => setLang(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLang(); } }} className={INPUT} />
                        <div className="flex flex-wrap gap-1.5 mt-2">
                            {list(pd.languages).map((l) => (
                                <span key={l} className={CHIP}>
                                    {l}
                                    <button type="button" aria-label={`Remove ${l}`} onClick={() => setP("languages", list(pd.languages).filter((x) => x !== l))} className="text-[#6B7280] cursor-pointer">×</button>
                                </span>
                            ))}
                        </div>
                    </div>
                    <KeywordPicker label="Work mode and job type" value={pd.jobPreferences || ""} onChange={(e) => setP("jobPreferences", e.target.value)} />
                    <div>
                        <span className="block text-xs font-semibold text-[#4A4A48] mb-1">Roles you want</span>
                        <RolePicker value={pd.lookingForRoles || []} onChange={(r) => setP("lookingForRoles", r)} />
                    </div>
                    <div className="flex flex-wrap gap-5">
                        <Check checked={pd.openToRelocate} onChange={(v) => setP("openToRelocate", v)}>Open to relocate abroad</Check>
                        <Check checked={pd.hasPassport} onChange={(v) => setP("hasPassport", v)}>I have a valid passport</Check>
                    </div>
                    {buttons(saveAbout, () => setEditing(null))}
                </FormBox>
            ) : facts.length > 0 || roles.length > 0 ? (
                <>
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 min-w-0">
                        {facts.map(([k, v]) => (
                            <div key={k} className="min-w-0">
                                <dt className="text-xs font-semibold text-[#6B7280]">{k}</dt>
                                <dd className="text-[13px] font-semibold text-[#141413] break-words">{v}</dd>
                            </div>
                        ))}
                    </dl>
                    {roles.length > 0 && (
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-[#6B7280] mb-1.5">Looking for</p>
                            <div className="flex flex-wrap gap-1.5">{roles.map((r) => <span key={r} className={CHIP}>{r}</span>)}</div>
                        </div>
                    )}
                </>
            ) : (
                <Note>Nothing here yet. Add your availability, expected salary, work mode and preferred countries. Recruiters can't see this section until you do.</Note>
            ),
        },

        {
            id: "resume", title: "Resume PDF", ownerOnly: true, has: !!resume,
            hint: "Recruiters get a View resume button at the top of your profile.",
            action: (
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={BTN_LIGHT}>
                    <IoCloudUploadOutline size={12} /> {uploading ? "Uploading…" : resume ? "Replace PDF" : "Upload PDF"}
                </button>
            ),
            body: resume ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white border border-[#EFEFEA] min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center text-[10px] font-bold shrink-0">PDF</div>
                        <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-[#141413] truncate">{resume.name || "Resume.pdf"}</p>
                            <p className="text-[11px] text-[#6B7280]">{kb(resume.size)}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <a href={resume.url} target="_blank" rel="noreferrer" className={BTN_LIGHT}><IoOpenOutline size={12} /> View</a>
                        <IconBtn Icon={IoTrashOutline} label="Delete resume" danger onClick={removePdf} />
                    </div>
                </div>
            ) : (
                <Note>No resume uploaded. Upload a PDF under 5 MB, and recruiters get a View resume button in your header.</Note>
            ),
        },
    ];

    const shown = sections.filter((s) => isOwner || (s.has && !s.ownerOnly));
    const ordered = [...shown.filter((s) => s.has), ...shown.filter((s) => !s.has)];
    const firstEmpty = ordered.findIndex((s) => !s.has);

    const title = profile.title || about.targetRole || about.currentRole;
    const avatar = "w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover bg-white";
    const initial = profile.name?.[0]?.toUpperCase() || "?";

    const header = (
        <section id="sec-basicInfo" className="min-w-0">
            {err && <p role="alert" className="mb-3 text-xs font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 break-words">{err}</p>}

            <div className="flex items-start gap-4 min-w-0">
                <div className="relative shrink-0">
                    {showPhoto ? (
                        <img src={profile.photoURL} alt={profile.name || "Candidate"} className={avatar} style={{ border: "2px solid #fff", boxShadow: "0 6px 20px rgba(0,0,0,0.07)" }} />
                    ) : (
                        <div className={`${avatar} flex items-center justify-center text-3xl font-extrabold text-white`} style={{ background: BLUE, border: "2px solid #fff" }}>{initial}</div>
                    )}
                    {isOwner && profile.photoURL && profile.showPhotoToRecruiters === false && (
                        <span title="Photo hidden from recruiters" className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#141413] text-white flex items-center justify-center border-2 border-white">
                            <IoEyeOffOutline size={11} />
                        </span>
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl sm:text-2xl font-bold text-[#141413] tracking-tight break-words">{profile.name || "Your name"}</h2>
                        {profile.openToWork && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0] shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" /> Open to work
                            </span>
                        )}
                        {about.isFresher && <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white text-[#4A4A48] border border-[#EFEFEA] shrink-0">Fresher</span>}
                    </div>
                    {(title || isOwner) && <p className="text-sm font-semibold text-[#4A4A48] mt-0.5 break-words">{title || "Add your headline"}</p>}
                    {chips.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {chips.map(([Icon, t]) => (
                                <span key={t} className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white border border-[#EFEFEA] text-xs font-semibold text-[#141413] break-words max-w-full">
                                    <Icon size={12} className="text-[#3B82F6] shrink-0" /> <span className="break-words">{t}</span>
                                </span>
                            ))}
                        </div>
                    )}
                </div>
                {pencil("Edit header", openHeader, editing !== "header")}
            </div>

            {editing === "header" ? (
                <div className="mt-4"><FormBox>
                    <div className="flex items-center gap-4">
                        <div className="relative shrink-0">
                            {hd.photoURL ? <img src={hd.photoURL} alt="Your photo" className="w-16 h-16 rounded-2xl object-cover border border-[#E5E5DF]" />
                                : <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white" style={{ background: BLUE }}>{(hd.name || "?")[0].toUpperCase()}</div>}
                            <button type="button" aria-label="Change photo" disabled={photo.uploading} onClick={() => photoRef.current?.click()}
                                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#141413] text-white flex items-center justify-center cursor-pointer"><IoCameraOutline size={14} /></button>
                            <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => photo.upload(e.target.files?.[0])} />
                        </div>
                        <div className="text-xs text-[#6B7280] min-w-0">
                            <p className="font-semibold text-[#141413]">Profile photo (required)</p>
                            <p className="break-words">{photo.uploading ? "Uploading…" : photo.error || "Use a clear, front-facing photo."}</p>
                        </div>
                    </div>
                    <Check checked={hd.showPhotoToRecruiters !== false} onChange={(v) => setH("showPhotoToRecruiters", v)}>Show my photo to recruiters</Check>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Fields d={hd} set={setH} fields={[
                            ["name", "Full name"], ["title", "Headline / target role", { ph: "e.g. Full Stack Developer" }],
                            ["email", "Contact email", { type: "email" }],
                        ]} />
                        <div>
                            <span className="block text-xs font-semibold text-[#4A4A48] mb-1">Phone</span>
                            <PhoneField countryCode={hd.countryCode} phone={hd.phone} onCountryChange={(v) => setH("countryCode", v)} onPhoneChange={(v) => setH("phone", v)} />
                        </div>
                    </div>
                    <div>
                        <span className="block text-xs font-semibold text-[#4A4A48] mb-1">Current location</span>
                        <LocationField country={hd.country} state={hd.state} city={hd.city} onChange={(l) => setHd((d) => ({ ...d, ...l }))} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Fields d={hd} set={setH} fields={[["linkedin", "LinkedIn URL"], ["github", "GitHub URL"], ["portfolio", "Portfolio URL"], ["twitter", "Twitter / X URL"]]} />
                    </div>
                    <Check checked={hd.openToWork} onChange={(v) => setH("openToWork", v)}>Open to work</Check>
                    {buttons(saveHeader, () => setEditing(null), !hd.photoURL || !(hd.name || "").trim())}
                </FormBox></div>
            ) : (
                <>
                    <div className="mt-4 flex flex-wrap items-center gap-2 min-w-0">
                        {place && <span className={PILL}><IoLocationOutline size={13} className="text-[#6B7280] shrink-0" /><span className="truncate">{place}</span></span>}
                        {profile.email && (isOwner || revealed ? (
                            <a href={`mailto:${profile.email}`} className={`${PILL} hover:bg-[#F2F2EC]`}><IoMailOutline size={13} className="text-[#6B7280] shrink-0" /><span className="truncate">{profile.email}</span></a>
                        ) : (
                            <button type="button" onClick={() => !onAuthRequired?.() && setRevealed(true)} className={`${PILL} font-semibold text-[#141413] hover:bg-[#F2F2EC] cursor-pointer`}>
                                <IoMailOutline size={13} className="text-[#3B82F6] shrink-0" /> Show contact
                            </button>
                        ))}
                        {profile.phone && (isOwner || revealed) ? (
                            <span className={PILL}><IoCallOutline size={13} className="text-[#6B7280] shrink-0" />{[profile.countryCode, profile.phone].filter(Boolean).join(" ")}</span>
                        ) : isOwner && (
                            <button type="button" onClick={openHeader} className={`${PILL} font-semibold text-[#3B82F6] hover:bg-[#F2F2EC] cursor-pointer`}>
                                <IoCallOutline size={13} className="shrink-0" /> + Add phone
                            </button>
                        )}
                        {LINKS.map(([k, Icon, label]) => profile[k] && (
                            <a key={k} href={url(profile[k])} target="_blank" rel="noreferrer" title={label} aria-label={label} className={`${PILL} hover:bg-[#F2F2EC]`}>
                                <Icon size={13} className="shrink-0" /><span className="hidden sm:inline">{label}</span>
                            </a>
                        ))}
                    </div>

                    {!isOwner && (resume || isEmployerVisitor) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {resume && (
                                <button type="button" onClick={openResume} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#3B82F6] hover:opacity-90 cursor-pointer">
                                    <IoOpenOutline size={13} /> View resume
                                </button>
                            )}
                            {isEmployerVisitor && (
                                <button type="button" onClick={message} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#141413] hover:opacity-90 cursor-pointer">
                                    <IoChatbubbleOutline size={13} /> Message
                                </button>
                            )}
                        </div>
                    )}

                    {isOwner && !profile.photoURL && (
                        <div className="mt-3"><Note>Add a profile photo. Recruiters see your initial until you do, and a photo is required to publish your profile.</Note></div>
                    )}
                    {isOwner && (
                        <p className="mt-3 text-xs text-[#4A4A48] lg:hidden">
                            Profile strength <b className="text-[#141413]">{strength}%</b> ·{" "}
                            <button type="button" onClick={onOpenProfileStrength} className="font-semibold text-[#3B82F6] hover:underline cursor-pointer">View details</button>
                        </p>
                    )}
                </>
            )}
        </section>
    );

    return (
        <div
            className="rounded-[28px] bg-[#FCFCFA] p-5 sm:p-8 w-full min-w-0 overflow-hidden flex flex-col divide-y divide-[#EFEFEA] [&>section]:py-6 [&>section:first-of-type]:pt-0 [&>section:last-of-type]:pb-0"
            style={{ border: "1px solid #EFEFEA", boxShadow: "0 4px 24px rgba(15,23,42,0.04)" }}
        >
            <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => { onPdf(e.target.files?.[0]); e.target.value = ""; }} />
            {header}
            {ordered.map((s, n) => (
                <Fragment key={s.id}>
                    {n === firstEmpty && (
                        <section style={{ paddingTop: 12, paddingBottom: 12 }}>
                            <p className="text-xs font-semibold text-[#6B7280]">Not visible to recruiters yet. Add these to complete your profile.</p>
                        </section>
                    )}
                    <section id={`sec-${s.id}`} className="scroll-mt-24 min-w-0">
                        <div className="flex items-start justify-between gap-3 mb-3 min-w-0">
                            <div className="min-w-0 flex-1">
                                <h3 className="text-[15px] font-bold text-[#141413] break-words">{s.title}</h3>
                                {isOwner && s.hint && <p className="text-[11.5px] text-[#6B7280] mt-0.5 break-words">{s.hint}</p>}
                            </div>
                            {s.action}
                        </div>
                        {s.body}
                    </section>
                </Fragment>
            ))}
        </div>
    );
}