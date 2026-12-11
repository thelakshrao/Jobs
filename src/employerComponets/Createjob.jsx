"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { collection, addDoc, updateDoc, doc, getDoc } from "firebase/firestore";
import { canPostJob, canEditJob } from "@/lib/employerRoles";
import { Briefcase, HardHat, Car, Bike, Hammer, Zap, Wrench, Utensils, Sparkles, Shield, Package, Ruler, UserPlus, AlertCircle, Check } from "lucide-react";
import * as C from "@/app/employer/dashboard/create-job/constants";
import DetailSectionsEditor from "@/components/jobs/DetailSectionsEditor";
import { legacyToSections, buildPlainDescription, validateSections } from "@/lib/jobSections";
import {
  StepRail, StepProgress, FieldCard, Field, Input, ChoiceTile, SegmentedControl,
  SearchableSelect, SkillTagInput, LivePreviewCard, MobilePreviewDrawer, StickyFooter, cls,
} from "@/employerComponets/jobWizard/WizardPrimitives";

const ICONS = { Car, Bike, HardHat, Hammer, Zap, Wrench, Utensils, Sparkles, Shield, Package, Ruler, UserPlus };
const SALARY_UNITS = ["LPA", "CTC", "Per Month", "Per Week", "Per Day", "Per Hour"];
const TA = "w-full px-3.5 py-2.5 text-[14px] text-[#0A0A0A] bg-white rounded-[10px] border border-[#E8E8E3] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6]";
const today = new Date().toISOString().split("T")[0];

const STEPS = [
  { id: 1, label: "Basics", desc: "Role and location", tip: "Be specific about the role and the place. Clear posts attract the right people." },
  { id: 2, label: "Requirements", desc: "Who you want", tip: "List only what is truly needed. Long wish-lists scare good applicants away." },
  { id: 3, label: "Pay & Benefits", desc: "Pay, perks, timeline", tip: "Showing the pay usually brings more applications than leaving it open." },
  { id: 4, label: "Description & Review", desc: "Final check", tip: "Check the preview. That is exactly what applicants will see." },
];

const INITIAL = {
  hiringTrack: null, title: "", industry: "", workType: "On-site", jobType: "Full-time",
  targetCountry: "India", state: "", city: "", addressLine: "", language: "English",
  department: "", experienceLevel: "", education: "", skills: [], noticePeriod: "", vacancies: 1,
  payStructure: "Salary Range", currencies: ["INR"], currencySymbol: "₹", salaryUnit: "LPA",
  salaryMin: "", salaryMax: "", fixedSalary: "", hourlyRate: "", perks: [],
  jobStartDate: "", applicationDeadline: "", urgency: "Medium",
  contactMethods: ["in_app"], contactPhone: "",
  skilled: { workerType: "", engagement: "", shift: "", duration: "", experience: "", facilities: [], documents: [] },
  detailSections: legacyToSections({}), description: "",
};

const withTrack = (f, t) => ({
  ...f, hiringTrack: t,
  ...(t === "skilled"
    ? { workType: "On-site", jobType: "", payStructure: "Fixed", salaryUnit: "Per Day" }
    : { jobType: "Full-time", payStructure: "Salary Range", salaryUnit: "LPA" }),
});

const hasPay = (f) =>
  f.payStructure === "Negotiable" ||
  !!(f.payStructure === "Salary Range" ? f.salaryMin && f.salaryMax : f.payStructure === "Fixed" ? f.fixedSalary : f.hourlyRate);

// Returns a list of problems for one step. Empty list = step is fine.
const check = (f, s) => {
  const e = [], k = f.skilled, sk = f.hiringTrack === "skilled";
  const need = (ok, msg) => { if (!ok) e.push(msg); };
  if (s === 1) {
    if (sk) { need(k.workerType, "Choose the type of worker"); need(k.engagement, "Choose the type of work"); }
    else { need(f.industry, "Choose an industry"); need(f.title.trim(), "Enter the job title"); }
    need(f.targetCountry, "Choose a country");
    if (sk || f.workType !== "Remote") { need(f.state, "Enter the state"); need(f.city, "Enter the city"); }
  }
  if (s === 2) {
    if (sk) { need(k.shift, "Choose a shift"); need(k.duration, "Choose how long the work lasts"); }
    else { need(f.experienceLevel, "Choose an experience level"); need(f.skills.length >= 3, "Add at least 3 skills"); }
  }
  if (s === 3) {
    need(hasPay(f), "Enter the pay (or choose Negotiable)");
    need(f.contactMethods.length, "Choose at least one contact method");
    if (f.contactMethods.some((m) => m !== "in_app")) need(f.contactPhone.trim(), "Enter a phone number");
    if (f.payStructure === "Salary Range" && +f.salaryMin > +f.salaryMax && f.salaryMax) e.push("Minimum pay is higher than maximum");
    if (f.applicationDeadline && f.applicationDeadline < today) e.push("Deadline is in the past");
    if (f.jobStartDate && f.applicationDeadline && f.jobStartDate < f.applicationDeadline) e.push("Start date is before the deadline");
  }
  return e;
};

const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const api = (path, body) =>
  fetch(`https://countriesnow.space/api/v0.1/countries/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json()).then((d) => d?.data).catch(() => null);

function Chips({ opts, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => {
        const id = o.id || o, on = value.includes(id);
        return (
          <button key={id} type="button" aria-pressed={on} onClick={() => onChange(toggleIn(value, id))}
            className={cls("min-h-10 px-3.5 py-2 rounded-[10px] border text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors",
              on ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "bg-white text-[#0A0A0A] border-[#E8E8E3] hover:border-[#0A0A0A]/40")}>
            {on && <Check size={12} />}{o.label || o}
          </button>
        );
      })}
    </div>
  );
}

// List if we have one from the API, plain text box if the API is down.
function Pick({ opts, value, onChange, placeholder }) {
  return opts.length
    ? <SearchableSelect options={opts} value={value} onChange={onChange} placeholder={placeholder} />
    : <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

function LocationFields({ f, setForm, remote }) {
  const [states, setStates] = useState([]), [cities, setCities] = useState([]);
  const up = (p) => setForm((x) => ({ ...x, ...p }));
  useEffect(() => { api("states", { country: f.targetCountry }).then((d) => setStates(d?.states?.map((s) => s.name) || [])); }, [f.targetCountry]);
  useEffect(() => {
    if (!f.state) { setCities([]); return; }
    api("state/cities", { country: f.targetCountry, state: f.state }).then((d) => setCities(d || []));
  }, [f.state, f.targetCountry]);
  return (
    <FieldCard title="Where is the work?">
      <Field label="Country">
        <SearchableSelect options={C.COUNTRIES} value={f.targetCountry} onChange={(v) => up({ targetCountry: v, state: "", city: "" })} placeholder="Select country" />
      </Field>
      {!remote && (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="State / Region"><Pick opts={states} value={f.state} onChange={(v) => up({ state: v, city: "" })} placeholder="Select state" /></Field>
            <Field label="City"><Pick opts={cities} value={f.city} onChange={(v) => up({ city: v })} placeholder="Select city" /></Field>
          </div>
          <Field label="Address or site name" optional helper="Building, street or site name">
            <Input value={f.addressLine} onChange={(e) => up({ addressLine: e.target.value })} />
          </Field>
        </>
      )}
    </FieldCard>
  );
}

export default function CreateJob({ draftId, initialTrack }) {
  const router = useRouter();
  const [form, setForm] = useState(() => (["professional", "skilled"].includes(initialTrack) ? withTrack(INITIAL, initialTrack) : INITIAL));
  const [step, setStep] = useState(1);
  const [id, setId] = useState(draftId || null);
  const [existing, setExisting] = useState(null);
  const [emp, setEmp] = useState(null);
  const [errs, setErrs] = useState([]);
  const [busy, setBusy] = useState("");
  const [saved, setSaved] = useState("");
  const [hi, setHi] = useState(false);
  const [loading, setLoading] = useState(!!draftId);

  useEffect(() => auth.onAuthStateChanged(async (u) => {
    if (!u) return;
    const s = await getDoc(doc(db, "employers", u.uid)).catch(() => null);
    if (s?.exists()) { const d = s.data(); setEmp(d); setForm((f) => ({ ...f, contactPhone: f.contactPhone || d.phone || "" })); }
  }), []);

  useEffect(() => {
    if (!draftId) return;
    getDoc(doc(db, "jobs", draftId)).then((s) => {
      if (!s.exists()) return;
      const d = s.data();
      setExisting({ id: s.id, ...d });
      setForm({
        ...INITIAL,
        // only copy fields the form knows about, so counters/timestamps are never overwritten
        ...Object.fromEntries(Object.keys(INITIAL).filter((k) => k in d).map((k) => [k, d[k]])),
        hiringTrack: d.hiringTrack || "professional",
        skilled: { ...INITIAL.skilled, ...d.skilled },
        detailSections: d.detailSections?.length ? d.detailSections : legacyToSections(d),
      });
    }).finally(() => setLoading(false));
  }, [draftId]);

  const sk = form.hiringTrack === "skilled", k = form.skilled, ps = form.payStructure;
  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v }));
  const ev = (key) => (e) => set(key)(e.target.value);
  const setK = (key) => (v) => setForm((f) => ({ ...f, skilled: { ...f.skilled, [key]: v } }));
  const loc = (arr) => arr.map((o) => ({ id: o.id, label: hi ? o.hi : o.en }));
  const keep = existing?.status || "Draft"; // never flip a live job back to Draft
  const issues = [1, 2, 3].flatMap((s) => check(form, s)).concat(sk ? [] : validateSections(form.detailSections));
  const errorSteps = step === 4 ? [1, 2, 3].filter((s) => check(form, s).length) : errs.length ? [step] : [];

  const go = (s) => { setErrs([]); setStep(s); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const persist = async (status) => {
    const u = auth.currentUser;
    if (!u) return false;
    const role = emp?.companyRole || "Owner";
    if (!canPostJob(role) || (existing && !canEditJob(role, existing, u.uid))) { setErrs(["You don't have permission to edit this job."]); return false; }
    const cid = emp?.companyId || u.uid, now = new Date().toISOString();
    const sections = sk ? (form.description.trim() ? [{ id: "desc", title: "Job Description", body: form.description.trim() }] : []) : form.detailSections;
    const payload = {
      ...form,
      title: form.title.trim() || k.workerType,
      industry: sk ? C.SKILLED_WORKER_ROLES.find((r) => r.id === k.workerType)?.industry || "" : form.industry,
      detailSections: sections, description: buildPlainDescription(sections), requirements: "", benefits: "",
      companyName: emp?.company || "", status, companyId: cid, employerUid: cid, postedBy: existing?.postedBy || u.uid,
      updatedAt: now, type: form.jobType,
      location: form.workType === "Remote" ? "Remote" : [form.city, form.state].filter(Boolean).join(", "),
      ...(status === "Open" ? { publishedAt: now } : {}),
    };
    try {
      if (id) await updateDoc(doc(db, "jobs", id), payload);
      else setId((await addDoc(collection(db, "jobs"), { ...payload, createdAt: now, applicants: 0, starred: false })).id);
      return true;
    } catch (err) { console.error(err); setErrs(["Could not save. Please try again."]); return false; }
  };

  const next = async () => {
    const e = check(form, step);
    setErrs(e);
    if (e.length || busy) return;
    setBusy("next");
    const ok = await persist(keep);
    setBusy("");
    if (ok) go(step + 1);
  };
  const saveDraft = async () => { setBusy("save"); if (await persist(keep)) setSaved("Saved just now"); setBusy(""); };
  const publish = async () => { setBusy("publish"); if (await persist("Open")) router.push("/employer/dashboard"); setBusy(""); };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><div className="w-6 h-6 border-2 border-[#0A0A0A] border-t-transparent rounded-full animate-spin" /></div>;

  if (!form.hiringTrack) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <h1 className="text-[32px] font-semibold text-[#0A0A0A] tracking-tight">What kind of hiring are you doing?</h1>
        <p className="text-[14px] text-[#6B7280] mt-1.5 mb-8">Pick one. You can post the other type any time.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <ChoiceTile icon={Briefcase} title="Office & professional roles" subtitle="Developers, accountants, managers, designers" onClick={() => setForm((f) => withTrack(f, "professional"))} />
          <ChoiceTile icon={HardHat} title="Skilled workers & daily work" subtitle="Drivers, delivery partners, construction labour, cooks, maids, security guards, electricians" onClick={() => setForm((f) => withTrack(f, "skilled"))} />
        </div>
      </div>
    );
  }

  const Amt = (label, key) => <Field label={label}><Input type="number" min={0} value={form[key]} onChange={ev(key)} /></Field>;

  return (
    <div className="flex" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <StepRail steps={STEPS} current={step} completedSteps={STEPS.map((s) => s.id).filter((i) => i < step)} errorSteps={errorSteps}
        onStepClick={go} title="Post a job" subtitle={sk ? "4 simple steps, about 2 minutes." : "4 simple steps, about 5 minutes."}
        autosaveLabel={saved || "Saves when you click Next"} />

      <div className="flex-1 min-w-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex gap-8 items-start">
          <div className="flex-1 min-w-0 max-w-2xl space-y-5">
            <StepProgress current={step} total={4} stepTitle={STEPS[step - 1].label} errorSteps={errorSteps} onStepClick={go} />
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-[28px] font-semibold text-[#0A0A0A] tracking-tight">{STEPS[step - 1].label}</h1>
              <div className="flex gap-2 shrink-0">
                {step === 1 && !id && <button type="button" onClick={() => set("hiringTrack")(null)} className="text-[12.5px] font-medium text-[#6B7280] hover:text-[#0A0A0A] border border-[#E8E8E3] bg-white rounded-lg px-3 py-1.5 cursor-pointer">Change type</button>}
                {sk && <button type="button" onClick={() => setHi((h) => !h)} className="text-[12.5px] font-semibold text-[#0A0A0A] border border-[#E8E8E3] bg-white rounded-lg px-3 py-1.5 cursor-pointer">{hi ? "English" : "हिन्दी"}</button>}
              </div>
            </div>
            <MobilePreviewDrawer form={form} companyName={emp?.company} />

            {/* STEP 1 — BASICS */}
            {step === 1 && (sk ? (
              <>
                <FieldCard title="What work do you need?" subtitle="Tap one">
                  <div className="grid sm:grid-cols-2 gap-3">
                    {C.SKILLED_WORKER_ROLES.map((r) => (
                      <ChoiceTile key={r.id} icon={ICONS[r.icon]} title={hi ? r.hi : r.en} selected={k.workerType === r.id} onClick={() => setK("workerType")(r.id)} />
                    ))}
                  </div>
                </FieldCard>
                <FieldCard title="How will they work?">
                  <Field label="Type of work">
                    <SegmentedControl large options={loc(C.SKILLED_ENGAGEMENT_TYPES)} value={k.engagement}
                      onChange={(v) => setForm((f) => ({ ...f, jobType: v, skilled: { ...f.skilled, engagement: v } }))} />
                  </Field>
                  <Field label="Job title" optional helper="Leave blank to use the worker type">
                    <Input value={form.title} onChange={ev("title")} placeholder={k.workerType || "e.g. Driver for family"} />
                  </Field>
                </FieldCard>
              </>
            ) : (
              <FieldCard title="About the role">
                <Field label="Industry"><SearchableSelect options={C.INDUSTRIES} value={form.industry} onChange={set("industry")} placeholder="Search industry" allowCustom customLabel="industry" /></Field>
                <Field label="Job title" helper={form.industry ? `Suggestions for ${form.industry}` : "Start typing for suggestions"}>
                  <Input list="titles" value={form.title} onChange={ev("title")} placeholder="e.g. Full Stack Developer" />
                  <datalist id="titles">{(C.JOB_TITLES_BY_INDUSTRY[form.industry] || C.JOB_TITLE_SUGGESTIONS).map((t) => <option key={t} value={t} />)}</datalist>
                </Field>
                <Field label="Department" optional>
                  <Input list="depts" value={form.department} onChange={ev("department")} placeholder="e.g. Engineering" />
                  <datalist id="depts">{C.DEPARTMENT_SUGGESTIONS.map((t) => <option key={t} value={t} />)}</datalist>
                </Field>
                <Field label="Work mode"><SegmentedControl options={C.WORK_TYPES} value={form.workType} onChange={set("workType")} /></Field>
                <Field label="Job type"><SegmentedControl options={C.JOB_TYPES} value={form.jobType} onChange={set("jobType")} /></Field>
              </FieldCard>
            ))}
            {step === 1 && <LocationFields f={form} setForm={setForm} remote={!sk && form.workType === "Remote"} />}

            {/* STEP 2 — REQUIREMENTS */}
            {step === 2 && (sk ? (
              <>
                <FieldCard title="Work schedule">
                  <Field label="Shift"><SegmentedControl large options={loc(C.SKILLED_SHIFTS)} value={k.shift} onChange={setK("shift")} /></Field>
                  <Field label="How long is the work?"><SegmentedControl large options={loc(C.SKILLED_DURATIONS)} value={k.duration} onChange={setK("duration")} /></Field>
                  <Field label="Workers needed"><Input type="number" min={1} value={form.vacancies} onChange={(e) => set("vacancies")(Math.max(1, Number(e.target.value)))} /></Field>
                </FieldCard>
                <FieldCard title="What should the worker have?">
                  <Field label="Experience" optional><SegmentedControl large options={loc(C.SKILLED_EXPERIENCE_OPTIONS)} value={k.experience} onChange={setK("experience")} /></Field>
                  <Field label="Documents" optional><Chips opts={loc(C.SKILLED_DOCUMENTS)} value={k.documents} onChange={setK("documents")} /></Field>
                </FieldCard>
              </>
            ) : (
              <FieldCard title="Who are you looking for?">
                <Field label="Experience level"><SegmentedControl options={C.EXP_LEVELS} value={form.experienceLevel} onChange={set("experienceLevel")} /></Field>
                <Field label="Key skills" helper="Add at least 3. Press Enter after each."><SkillTagInput tags={form.skills} onChange={set("skills")} /></Field>
                <Field label="Education" optional><SearchableSelect options={C.EDUCATION_OPTIONS} value={form.education} onChange={set("education")} placeholder="Select education" /></Field>
                <Field label="Notice period" optional><SearchableSelect options={C.NOTICE_PERIOD_OPTIONS} value={form.noticePeriod} onChange={set("noticePeriod")} placeholder="Select notice period" /></Field>
                <Field label="Vacancies"><Input type="number" min={1} value={form.vacancies} onChange={(e) => set("vacancies")(Math.max(1, Number(e.target.value)))} /></Field>
              </FieldCard>
            ))}

            {/* STEP 3 — PAY, BENEFITS, TIMELINE */}
            {step === 3 && (
              <>
                <FieldCard title="Pay">
                  {!sk && <Field label="Pay type"><SegmentedControl options={C.PAY_STRUCTURES} value={ps} onChange={set("payStructure")} /></Field>}
                  <Field label="Currency">
                    <SearchableSelect options={C.CURRENCIES.map((c) => c.code)} value={form.currencies[0]} placeholder="Currency"
                      onChange={(v) => setForm((f) => ({ ...f, currencies: [v], currencySymbol: C.CURRENCIES.find((c) => c.code === v).symbol }))} />
                  </Field>
                  {(sk || ["Salary Range", "Fixed"].includes(ps)) && (
                    <Field label={sk ? "Pay per" : "Salary unit"}>
                      <SegmentedControl large={sk} options={sk ? loc(C.SKILLED_PAY_UNITS) : SALARY_UNITS} value={form.salaryUnit}
                        onChange={sk ? (v) => setForm((f) => ({ ...f, salaryUnit: v, payStructure: v === "Negotiable" ? "Negotiable" : "Fixed" })) : set("salaryUnit")} />
                    </Field>
                  )}
                  {ps === "Salary Range" ? <div className="grid grid-cols-2 gap-4">{Amt("Minimum", "salaryMin")}{Amt("Maximum", "salaryMax")}</div>
                    : ps === "Fixed" ? Amt("Amount", "fixedSalary") : ps === "Hourly" ? Amt("Hourly rate", "hourlyRate") : null}
                </FieldCard>
                <FieldCard title={sk ? "What do you provide?" : "Benefits & perks"} subtitle="Optional">
                  <Chips opts={sk ? loc(C.SKILLED_FACILITIES) : C.ALL_PERKS} value={sk ? k.facilities : form.perks} onChange={sk ? setK("facilities") : set("perks")} />
                </FieldCard>
                <FieldCard title="Timeline & contact">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Start date" optional helper="Blank means immediately"><Input type="date" value={form.jobStartDate} onChange={ev("jobStartDate")} /></Field>
                    <Field label="Application deadline" optional><Input type="date" min={today} value={form.applicationDeadline} onChange={ev("applicationDeadline")} /></Field>
                  </div>
                  <Field label="Hiring urgency" optional><SegmentedControl options={C.URGENCY_OPTIONS} value={form.urgency} onChange={set("urgency")} /></Field>
                  <Field label="How can applicants reach you?"><Chips opts={loc(C.CONTACT_METHODS)} value={form.contactMethods} onChange={set("contactMethods")} /></Field>
                  {form.contactMethods.some((m) => m !== "in_app") && (
                    <Field label="Phone number" helper="Shown publicly on the job post"><Input type="tel" value={form.contactPhone} onChange={ev("contactPhone")} /></Field>
                  )}
                </FieldCard>
              </>
            )}

            {/* STEP 4 — DESCRIPTION & REVIEW */}
            {step === 4 && (
              <>
                {sk ? (
                  <FieldCard title="Anything else workers should know?" subtitle="Optional">
                    <textarea rows={5} className={TA} value={form.description} onChange={ev("description")} placeholder="Work details, site rules, timings…" />
                  </FieldCard>
                ) : (
                  <DetailSectionsEditor sections={form.detailSections} onChange={set("detailSections")} />
                )}
                <FieldCard title="Post language">
                  <SearchableSelect options={C.LANGUAGES} value={form.language} onChange={set("language")} placeholder="Select language" />
                </FieldCard>
                <FieldCard title="Before you publish">
                  {issues.length ? (
                    <ul className="space-y-1.5">{issues.map((m, i) => <li key={i} className="text-[13px] text-[#DC2626] flex items-center gap-1.5"><AlertCircle size={13} className="shrink-0" />{m}</li>)}</ul>
                  ) : (
                    <p className="text-[13.5px] text-[#0A0A0A] flex items-center gap-1.5"><Check size={14} className="text-[#3B82F6]" />All required details are filled. Check the preview, then publish.</p>
                  )}
                </FieldCard>
              </>
            )}

            {errs.length > 0 && (
              <div className="flex gap-2 bg-red-50 border border-red-200 text-[#DC2626] text-[13px] font-medium px-4 py-3 rounded-xl">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <ul className="space-y-0.5">{errs.map((m) => <li key={m}>{m}</li>)}</ul>
              </div>
            )}
          </div>

          <aside className="hidden xl:block w-80 shrink-0 sticky top-20">
            <LivePreviewCard form={form} companyName={emp?.company} tip={STEPS[step - 1].tip} />
          </aside>
        </div>

        <StickyFooter step={step} totalSteps={4} onSaveDraft={saveDraft} onBack={() => go(step - 1)} onNext={next} onPublish={publish}
          saving={busy === "save"} publishing={busy === "publish"} canPublish={!issues.length && !busy} publishNote={issues[0]} />
      </div>
    </div>
  );
}