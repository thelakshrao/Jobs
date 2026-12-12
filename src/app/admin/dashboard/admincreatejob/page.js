"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { collection, addDoc, updateDoc, doc, getDoc } from "firebase/firestore";
import {
  Briefcase,
  HardHat,
  Car,
  Bike,
  Hammer,
  Zap,
  Wrench,
  Utensils,
  Sparkles,
  Shield,
  Package,
  Ruler,
  UserPlus,
  AlertCircle,
  Check,
  Building2,
} from "lucide-react";
import * as C from "@/app/employer/dashboard/create-job/constants";
import DetailSectionsEditor from "@/components/jobs/DetailSectionsEditor";
import {
  legacyToSections,
  buildPlainDescription,
  validateSections,
} from "@/lib/jobSections";
import {
  StepRail,
  StepProgress,
  FieldCard,
  Field,
  Input,
  ChoiceTile,
  SegmentedControl,
  SearchableSelect,
  SkillTagInput,
  LivePreviewCard,
  MobilePreviewDrawer,
  StickyFooter,
  cls,
} from "@/employerComponets/jobWizard/WizardPrimitives";
import SuggestInput from "@/employerComponets/jobWizard/SuggestInput";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";

const ADMIN_COMPANY = "Jobs Abroad";
const PLATFORM_EMPLOYER_UID = "platform";

const ICONS = {
  Car,
  Bike,
  HardHat,
  Hammer,
  Zap,
  Wrench,
  Utensils,
  Sparkles,
  Shield,
  Package,
  Ruler,
  UserPlus,
};

const SALARY_UNITS = [
  "LPA",
  "CTC",
  "Per Month",
  "Per Week",
  "Per Day",
  "Per Hour",
];

const TA =
  "w-full px-3.5 py-2.5 text-[14px] text-[#0A0A0A] bg-white rounded-[10px] border border-[#E8E8E3] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6]";

const today = new Date().toISOString().split("T")[0];

const LEVELS = ["", "Junior ", "Senior "];
const titleOptions = (industry) => [
  ...new Set(
    [
      ...(C.JOB_TITLES_BY_INDUSTRY[industry] || []),
      ...C.JOB_TITLE_SUGGESTIONS,
      "Software Developer",
      "Java Developer",
      "Python Developer",
    ].flatMap((t) => LEVELS.map((l) => l + t)),
  ),
];

const STEPS = [
  {
    id: 1,
    label: "Basics",
    desc: "Role and location",
    tip: "Be specific about the role and the place. Clear posts attract the right people.",
  },
  {
    id: 2,
    label: "Requirements",
    desc: "Who you want",
    tip: "List only what is truly needed. Long wish-lists scare good applicants away.",
  },
  {
    id: 3,
    label: "Pay & Benefits",
    desc: "Pay, perks, timeline",
    tip: "Showing the pay usually brings more applications than leaving it open.",
  },
  {
    id: 4,
    label: "Description & Review",
    desc: "Final check",
    tip: "Check the preview. That is exactly what applicants will see.",
  },
];

const INITIAL = {
  hiringTrack: null,
  postingMode: "own",
  companyName: ADMIN_COMPANY,
  externalCompanyName: "",
  externalCareerUrl: "",
  referralCompanyName: "",
  referralContactName: "",
  referralContactPhone: "",
  title: "",
  industry: "",
  workType: "On-site",
  jobType: "Full-time",
  targetCountry: "India",
  state: "",
  city: "",
  addressLine: "",
  language: "English",
  department: "",
  experienceLevel: "",
  education: "",
  skills: [],
  noticePeriod: "",
  vacancies: 1,
  payStructure: "Salary Range",
  currencies: ["INR"],
  currencySymbol: "₹",
  salaryUnit: "LPA",
  salaryMin: "",
  salaryMax: "",
  fixedSalary: "",
  hourlyRate: "",
  perks: [],
  jobStartDate: "",
  applicationDeadline: "",
  urgency: "Medium",
  contactMethods: ["in_app"],
  contactPhone: "",
  skilled: {
    workerType: "",
    engagement: "",
    shift: "",
    duration: "",
    experience: "",
    facilities: [],
    documents: [],
  },
  detailSections: legacyToSections({}),
  description: "",
};

const withTrack = (f, t) => ({
  ...f,
  hiringTrack: t,
  ...(t === "skilled"
    ? {
      workType: "On-site",
      jobType: "",
      payStructure: "Fixed",
      salaryUnit: "Per Day",
    }
    : {
      jobType: "Full-time",
      payStructure: "Salary Range",
      salaryUnit: "LPA",
    }),
});

const hasPay = (f) =>
  f.payStructure === "Negotiable" ||
  !!(f.payStructure === "Salary Range"
    ? f.salaryMin && f.salaryMax
    : f.payStructure === "Fixed"
      ? f.fixedSalary
      : f.hourlyRate);

const check = (f, s) => {
  const e = [];
  const k = f.skilled;
  const sk = f.hiringTrack === "skilled";
  const need = (ok, msg) => {
    if (!ok) e.push(msg);
  };

  if (s === 1) {
    if (f.postingMode === "external") {
      need(f.externalCompanyName?.trim(), "Enter the external company name");
      need(f.externalCareerUrl?.trim(), "Enter the company careers page URL");
    }
    if (f.postingMode === "referral") {
      need(
        f.referralCompanyName?.trim(),
        "Enter the company you are referring to",
      );
    }
    if (sk) {
      need(k.workerType, "Choose the type of worker");
      need(k.engagement, "Choose the type of work");
    } else {
      need(f.industry, "Choose an industry");
      need(f.title.trim(), "Enter the job title");
    }
    need(f.targetCountry, "Choose a country");
    if (sk || f.workType !== "Remote") {
      need(f.state, "Enter the state");
      need(f.city, "Enter the city");
    }
  }
  if (s === 2) {
    if (sk) {
      need(k.shift, "Choose a shift");
      need(k.duration, "Choose how long the work lasts");
    } else {
      need(f.experienceLevel, "Choose an experience level");
      need(f.skills.length >= 3, "Add at least 3 skills");
    }
  }
  if (s === 3) {
    need(hasPay(f), "Enter the pay (or choose Negotiable)");
    need(f.contactMethods.length, "Choose at least one contact method");
    if (f.contactMethods.some((m) => m !== "in_app")) {
      need(f.contactPhone.trim(), "Enter a phone number");
    }
    if (
      f.payStructure === "Salary Range" &&
      +f.salaryMin > +f.salaryMax &&
      f.salaryMax
    ) {
      e.push("Minimum pay is higher than maximum");
    }
    if (f.applicationDeadline && f.applicationDeadline < today) {
      e.push("Deadline is in the past");
    }
    if (
      f.jobStartDate &&
      f.applicationDeadline &&
      f.jobStartDate < f.applicationDeadline
    ) {
      e.push("Start date is before the deadline");
    }
  }
  return e;
};

const toggleIn = (arr, v) =>
  arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];

const api = (path, body) =>
  fetch(`https://countriesnow.space/api/v0.1/countries/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
    .then((r) => r.json())
    .then((d) => d?.data)
    .catch(() => null);

function Chips({ opts, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => {
        const id = o.id || o;
        const on = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(toggleIn(value, id))}
            className={cls(
              "min-h-10 px-3.5 py-2 rounded-[10px] border text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors",
              on
                ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                : "bg-white text-[#0A0A0A] border-[#E8E8E3] hover:border-[#0A0A0A]/40",
            )}
          >
            {on && <Check size={12} />}
            {o.label || o}
          </button>
        );
      })}
    </div>
  );
}

function Pick({ opts, value, onChange, placeholder }) {
  return opts.length ? (
    <SearchableSelect
      options={opts}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
    />
  ) : (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  );
}

function LocationFields({ f, setForm, remote }) {
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const up = (p) => setForm((x) => ({ ...x, ...p }));

  useEffect(() => {
    api("states", { country: f.targetCountry }).then((d) =>
      setStates(d?.states?.map((s) => s.name) || []),
    );
  }, [f.targetCountry]);

  useEffect(() => {
    if (!f.state) {
      setCities([]);
      return;
    }
    api("state/cities", { country: f.targetCountry, state: f.state }).then(
      (d) => setCities(d || []),
    );
  }, [f.state, f.targetCountry]);

  return (
    <FieldCard title="Where is the work?">
      <Field label="Country">
        <SearchableSelect
          options={C.COUNTRIES}
          value={f.targetCountry}
          onChange={(v) => up({ targetCountry: v, state: "", city: "" })}
          placeholder="Select country"
        />
      </Field>
      {!remote && (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="State / Region">
              <Pick
                opts={states}
                value={f.state}
                onChange={(v) => up({ state: v, city: "" })}
                placeholder="Select state"
              />
            </Field>
            <Field label="City">
              <Pick
                opts={cities}
                value={f.city}
                onChange={(v) => up({ city: v })}
                placeholder="Select city"
              />
            </Field>
          </div>
          <Field
            label="Address or site name"
            optional
            helper="Building, street or site name"
          >
            <Input
              value={f.addressLine}
              onChange={(e) => up({ addressLine: e.target.value })}
            />
          </Field>
        </>
      )}
    </FieldCard>
  );
}

function AdminCreateJobInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");
  const initialTrack = searchParams.get("track");

  const [checking, setChecking] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [adminData, setAdminData] = useState(null);

  const [form, setForm] = useState(() =>
    ["professional", "skilled"].includes(initialTrack)
      ? withTrack(INITIAL, initialTrack)
      : INITIAL,
  );
  const [step, setStep] = useState(1);
  const [id, setId] = useState(draftId || null);
  const [existing, setExisting] = useState(null);
  const [errs, setErrs] = useState([]);
  const [busy, setBusy] = useState("");
  const [saved, setSaved] = useState("");
  const [hi, setHi] = useState(false);
  const [loading, setLoading] = useState(!!draftId);

  useEffect(() => {
    setSidebarCollapsed(getStoredSidebarCollapsed());
    const handleToggle = () =>
      setSidebarCollapsed(getStoredSidebarCollapsed());
    window.addEventListener(TOGGLE_EVENT, handleToggle);
    return () => window.removeEventListener(TOGGLE_EVENT, handleToggle);
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        router.replace("/admin");
        return;
      }
      try {
        const snap = await getDoc(doc(db, "admin_staff", user.uid));
        if (!snap.exists() || snap.data().status !== "active") {
          await signOut(auth);
          router.replace("/admin");
          return;
        }
        const d = snap.data();
        setAdminData({ ...d, email: d.email || user.email });
        setForm((f) => ({ ...f, contactPhone: f.contactPhone || d.phone || "" }));
        setChecking(false);
      } catch (err) {
        console.error(err);
        router.replace("/admin");
      }
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!draftId || checking) return;
    getDoc(doc(db, "jobs", draftId))
      .then((s) => {
        if (!s.exists()) return;
        const d = s.data();
        setExisting({ id: s.id, ...d });
        setForm({
          ...INITIAL,
          ...Object.fromEntries(
            Object.keys(INITIAL)
              .filter((k) => k in d)
              .map((k) => [k, d[k]]),
          ),
          hiringTrack: d.hiringTrack || "professional",
          skilled: { ...INITIAL.skilled, ...d.skilled },
          detailSections: d.detailSections?.length
            ? d.detailSections
            : legacyToSections(d),
        });
      })
      .finally(() => setLoading(false));
  }, [draftId, checking]);

  const sk = form.hiringTrack === "skilled";
  const k = form.skilled;
  const ps = form.payStructure;
  const postingMode = form.postingMode || "own";

  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v }));
  const ev = (key) => (e) => set(key)(e.target.value);
  const setK = (key) => (v) =>
    setForm((f) => ({ ...f, skilled: { ...f.skilled, [key]: v } }));
  const loc = (arr) => arr.map((o) => ({ id: o.id, label: hi ? o.hi : o.en }));

  const setMode = (mode) => {
    setForm((f) => ({
      ...f,
      postingMode: mode,
      externalCompanyName: "",
      externalCareerUrl: "",
      referralCompanyName: "",
      referralContactName: "",
      referralContactPhone: "",
      companyName: mode === "own" ? ADMIN_COMPANY : "",
    }));
  };

  const resolvedCompanyName =
    postingMode === "external"
      ? form.externalCompanyName?.trim() || ADMIN_COMPANY
      : postingMode === "referral"
        ? form.referralCompanyName?.trim() || ADMIN_COMPANY
        : ADMIN_COMPANY;

  const keep = existing?.status || "Draft";
  const issues = [1, 2, 3]
    .flatMap((s) => check(form, s))
    .concat(sk ? [] : validateSections(form.detailSections));
  const errorSteps =
    step === 4
      ? [1, 2, 3].filter((s) => check(form, s).length)
      : errs.length
        ? [step]
        : [];

  const go = (s) => {
    setErrs([]);
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const persist = async (status) => {
    const u = auth.currentUser;
    if (!u) return false;
    const now = new Date().toISOString();
    const sections = sk
      ? form.description.trim()
        ? [{ id: "desc", title: "Job Description", body: form.description.trim() }]
        : []
      : form.detailSections;

    const payload = {
      ...form,
      title: form.title.trim() || k.workerType,
      industry: sk
        ? C.SKILLED_WORKER_ROLES.find((r) => r.id === k.workerType)?.industry ||
        ""
        : form.industry,
      detailSections: sections,
      description: buildPlainDescription(sections),
      requirements: "",
      benefits: "",
      companyName: resolvedCompanyName,
      status,
      employerUid: postingMode === "own" ? PLATFORM_EMPLOYER_UID : null,
      postedByAdmin: true,
      postedByAdminUid: existing?.postedByAdminUid || u.uid,
      postedByAdminName: adminData?.name || "",
      updatedAt: now,
      type: form.jobType,
      location:
        form.workType === "Remote"
          ? "Remote"
          : [form.city, form.state].filter(Boolean).join(", "),
      ...(status === "Open" ? { publishedAt: now } : {}),
    };

    try {
      if (id) {
        await updateDoc(doc(db, "jobs", id), payload);
      } else {
        const created = await addDoc(collection(db, "jobs"), {
          ...payload,
          createdAt: now,
          applicants: 0,
          starred: false,
        });
        setId(created.id);
      }
      return true;
    } catch (err) {
      console.error(err);
      setErrs(["Could not save. Please try again."]);
      return false;
    }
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

  const saveDraft = async () => {
    setBusy("save");
    if (await persist(keep)) setSaved("Saved just now");
    setBusy("");
  };

  const publish = async () => {
    setBusy("publish");
    if (await persist("Open")) router.push("/admin/dashboard/adminjobs");
    setBusy("");
  };

  if (checking || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-7 h-7 border-[3px] border-black/15 border-t-[#3B82F6] rounded-full animate-spin" />
      </div>
    );
  }

  const Amt = (label, key) => (
    <Field label={label}>
      <Input type="number" min={0} value={form[key]} onChange={ev(key)} />
    </Field>
  );

  return (
    <>
      <AdminSidebar />
      <main
        className={cls(
          "pt-14 md:pt-0 min-h-screen bg-[#FCFCFA] text-[#0A0A0A] transition-all duration-200",
          sidebarCollapsed ? "md:ml-20" : "md:ml-60",
        )}
        style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
      >
        {!form.hiringTrack ? (
          <div className="max-w-3xl mx-auto px-4 sm:px-8 py-14">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] mb-3">
              Admin Job Control
            </span>
            <h1 className="text-[32px] font-semibold text-[#0A0A0A] tracking-tight">
              What kind of hiring are you posting?
            </h1>
            <p className="text-[14px] text-[#6B7280] mt-1.5 mb-8">
              Pick one. This job will be managed directly by the Jobs Abroad
              admin team.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <ChoiceTile
                icon={Briefcase}
                title="Office & professional roles"
                subtitle="Developers, accountants, managers, designers"
                onClick={() => setForm((f) => withTrack(f, "professional"))}
              />
              <ChoiceTile
                icon={HardHat}
                title="Skilled workers & daily work"
                subtitle="Drivers, delivery partners, construction labour, cooks, maids, security guards, electricians"
                onClick={() => setForm((f) => withTrack(f, "skilled"))}
              />
            </div>
          </div>
        ) : (
          <div className="flex">
            <StepRail
              steps={STEPS}
              current={step}
              completedSteps={STEPS.map((s) => s.id).filter((i) => i < step)}
              errorSteps={errorSteps}
              onStepClick={go}
              title="Post an admin job"
              subtitle={
                sk
                  ? "4 simple steps, about 2 minutes."
                  : "4 simple steps, about 5 minutes."
              }
              autosaveLabel={saved || "Saves when you click Next"}
            />

            <div className="flex-1 min-w-0">
              <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 flex gap-8 items-start">
                <div className="flex-1 min-w-0 max-w-2xl space-y-5">
                  <StepProgress
                    current={step}
                    total={4}
                    stepTitle={STEPS[step - 1].label}
                    errorSteps={errorSteps}
                    onStepClick={go}
                  />

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[28px] font-semibold text-[#0A0A0A] tracking-tight">
                        {STEPS[step - 1].label}
                      </h1>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {step === 1 && !id && (
                        <button
                          type="button"
                          onClick={() => set("hiringTrack")(null)}
                          className="text-[12.5px] font-medium text-[#6B7280] hover:text-[#0A0A0A] border border-[#E8E8E3] bg-white rounded-lg px-3 py-1.5 cursor-pointer"
                        >
                          Change type
                        </button>
                      )}
                      {sk && (
                        <button
                          type="button"
                          onClick={() => setHi((h) => !h)}
                          className="text-[12.5px] font-semibold text-[#0A0A0A] border border-[#E8E8E3] bg-white rounded-lg px-3 py-1.5 cursor-pointer"
                        >
                          {hi ? "English" : "हिन्दी"}
                        </button>
                      )}
                    </div>
                  </div>

                  <MobilePreviewDrawer
                    form={form}
                    companyName={resolvedCompanyName}
                  />

                  {step === 1 && (
                    <>
                      <FieldCard
                        title="Admin posting channel"
                        subtitle="Choose how this listing is hosted and managed."
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {[
                            {
                              key: "own",
                              title: "Jobs Abroad",
                              desc: "Direct platform listing managed by admin staff",
                            },
                            {
                              key: "external",
                              title: "External Listing",
                              desc: "Redirect applicants to an external careers URL",
                            },
                            {
                              key: "referral",
                              title: "Referral Post",
                              desc: "Collect applicants here and refer to partner",
                            },
                          ].map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setMode(opt.key)}
                              className={cls(
                                "text-left px-3.5 py-3 rounded-xl border transition-all cursor-pointer",
                                postingMode === opt.key
                                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                                  : "border-[#E8E8E3] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]/40",
                              )}
                            >
                              <p className="text-[13px] font-semibold">
                                {opt.title}
                              </p>
                              <p
                                className={cls(
                                  "text-[11px] mt-1 leading-relaxed",
                                  postingMode === opt.key
                                    ? "text-white/75"
                                    : "text-[#6B7280]",
                                )}
                              >
                                {opt.desc}
                              </p>
                            </button>
                          ))}
                        </div>

                        {postingMode === "own" && (
                          <div className="bg-[#FCFCFA] border border-[#E8E8E3] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                            <Building2
                              size={15}
                              className="text-[#3B82F6] shrink-0"
                            />
                            <p className="text-[12.5px] text-[#0A0A0A] font-medium">
                              Controlled by{" "}
                              <span className="font-semibold">
                                {ADMIN_COMPANY} Admin Staff
                              </span>
                              {adminData?.name ? ` · ${adminData.name}` : ""}
                            </p>
                          </div>
                        )}

                        {postingMode === "external" && (
                          <div className="space-y-3 pt-1">
                            <Field label="External company name">
                              <Input
                                placeholder="e.g. Google, Infosys, Accenture..."
                                value={form.externalCompanyName || ""}
                                onChange={(e) =>
                                  setForm((f) => ({
                                    ...f,
                                    externalCompanyName: e.target.value,
                                    companyName: e.target.value,
                                  }))
                                }
                              />
                            </Field>
                            <Field
                              label="Company careers page URL"
                              helper="Applicants will be redirected here when they click Apply"
                            >
                              <Input
                                placeholder="https://careers.company.com/job/..."
                                value={form.externalCareerUrl || ""}
                                onChange={(e) =>
                                  setForm((f) => ({
                                    ...f,
                                    externalCareerUrl: e.target.value,
                                  }))
                                }
                              />
                            </Field>
                          </div>
                        )}

                        {postingMode === "referral" && (
                          <div className="space-y-3 pt-1">
                            <div className="grid sm:grid-cols-2 gap-3">
                              <Field label="Company you're referring to">
                                <Input
                                  placeholder="e.g. Microsoft, TCS, Wipro..."
                                  value={form.referralCompanyName || ""}
                                  onChange={(e) =>
                                    setForm((f) => ({
                                      ...f,
                                      referralCompanyName: e.target.value,
                                      companyName: e.target.value,
                                    }))
                                  }
                                />
                              </Field>
                              <Field label="Contact person at company" optional>
                                <Input
                                  placeholder="e.g. Raj Sharma (HR)"
                                  value={form.referralContactName || ""}
                                  onChange={(e) =>
                                    setForm((f) => ({
                                      ...f,
                                      referralContactName: e.target.value,
                                    }))
                                  }
                                />
                              </Field>
                            </div>
                            <Field
                              label="Contact person phone"
                              optional
                              helper="Private to admin staff only — hidden from applicants"
                            >
                              <Input
                                type="tel"
                                placeholder="e.g. +91 98765 43210"
                                value={form.referralContactPhone || ""}
                                onChange={(e) =>
                                  setForm((f) => ({
                                    ...f,
                                    referralContactPhone: e.target.value,
                                  }))
                                }
                              />
                            </Field>
                          </div>
                        )}
                      </FieldCard>

                      {sk ? (
                        <>
                          <FieldCard
                            title="What work do you need?"
                            subtitle="Tap one. Tap again to un-select."
                          >
                            <div className="grid sm:grid-cols-2 gap-3">
                              {C.SKILLED_WORKER_ROLES.map((r) => (
                                <ChoiceTile
                                  key={r.id}
                                  icon={ICONS[r.icon]}
                                  title={hi ? r.hi : r.en}
                                  selected={k.workerType === r.id}
                                  onClick={() =>
                                    setK("workerType")(
                                      k.workerType === r.id ? "" : r.id,
                                    )
                                  }
                                />
                              ))}
                            </div>
                          </FieldCard>
                          <FieldCard title="How will they work?">
                            <Field label="Type of work">
                              <SegmentedControl
                                large
                                options={loc(C.SKILLED_ENGAGEMENT_TYPES)}
                                value={k.engagement}
                                onChange={(v) =>
                                  setForm((f) => ({
                                    ...f,
                                    jobType: v,
                                    skilled: { ...f.skilled, engagement: v },
                                  }))
                                }
                              />
                            </Field>
                            <Field
                              label="Job title"
                              optional
                              helper="Leave blank to use the worker type"
                            >
                              <Input
                                value={form.title}
                                onChange={ev("title")}
                                placeholder={
                                  k.workerType || "e.g. Driver for family"
                                }
                              />
                            </Field>
                          </FieldCard>
                        </>
                      ) : (
                        <FieldCard title="About the role">
                          <Field label="Industry">
                            <SearchableSelect
                              options={C.INDUSTRIES}
                              value={form.industry}
                              onChange={set("industry")}
                              placeholder="Search industry"
                              allowCustom
                              customLabel="industry"
                            />
                          </Field>
                          <Field
                            label="Job title"
                            helper="Type a few letters, for example “jun” or “react”"
                          >
                            <SuggestInput
                              value={form.title}
                              onChange={set("title")}
                              options={titleOptions(form.industry)}
                              placeholder="e.g. Full Stack Developer"
                            />
                          </Field>
                          <Field label="Department" optional>
                            <SuggestInput
                              value={form.department}
                              onChange={set("department")}
                              options={C.DEPARTMENT_SUGGESTIONS}
                              placeholder="e.g. Engineering"
                            />
                          </Field>
                          <Field label="Work mode">
                            <SegmentedControl
                              options={C.WORK_TYPES}
                              value={form.workType}
                              onChange={set("workType")}
                            />
                          </Field>
                          <Field label="Job type">
                            <SegmentedControl
                              options={C.JOB_TYPES}
                              value={form.jobType}
                              onChange={set("jobType")}
                            />
                          </Field>
                        </FieldCard>
                      )}

                      <LocationFields
                        f={form}
                        setForm={setForm}
                        remote={!sk && form.workType === "Remote"}
                      />
                    </>
                  )}

                  {step === 2 &&
                    (sk ? (
                      <>
                        <FieldCard title="Work schedule">
                          <Field label="Shift">
                            <SegmentedControl
                              large
                              options={loc(C.SKILLED_SHIFTS)}
                              value={k.shift}
                              onChange={setK("shift")}
                            />
                          </Field>
                          <Field label="How long is the work?">
                            <SegmentedControl
                              large
                              options={loc(C.SKILLED_DURATIONS)}
                              value={k.duration}
                              onChange={setK("duration")}
                            />
                          </Field>
                          <Field label="Workers needed">
                            <Input
                              type="number"
                              min={1}
                              value={form.vacancies}
                              onChange={(e) =>
                                set("vacancies")(
                                  Math.max(1, Number(e.target.value)),
                                )
                              }
                            />
                          </Field>
                        </FieldCard>
                        <FieldCard title="What should the worker have?">
                          <Field label="Experience" optional>
                            <SegmentedControl
                              clearable
                              large
                              options={loc(C.SKILLED_EXPERIENCE_OPTIONS)}
                              value={k.experience}
                              onChange={setK("experience")}
                            />
                          </Field>
                          <Field label="Documents" optional>
                            <Chips
                              opts={loc(C.SKILLED_DOCUMENTS)}
                              value={k.documents}
                              onChange={setK("documents")}
                            />
                          </Field>
                        </FieldCard>
                      </>
                    ) : (
                      <FieldCard title="Who are you looking for?">
                        <Field label="Experience level">
                          <SegmentedControl
                            options={C.EXP_LEVELS}
                            value={form.experienceLevel}
                            onChange={set("experienceLevel")}
                          />
                        </Field>
                        <Field
                          label="Key skills"
                          helper="Add at least 3. Press Enter after each."
                        >
                          <SkillTagInput
                            tags={form.skills}
                            onChange={set("skills")}
                          />
                        </Field>
                        <Field label="Education" optional>
                          <SearchableSelect
                            options={C.EDUCATION_OPTIONS}
                            value={form.education}
                            onChange={set("education")}
                            placeholder="Select education"
                          />
                        </Field>
                        <Field label="Notice period" optional>
                          <SearchableSelect
                            options={C.NOTICE_PERIOD_OPTIONS}
                            value={form.noticePeriod}
                            onChange={set("noticePeriod")}
                            placeholder="Select notice period"
                          />
                        </Field>
                        <Field label="Vacancies">
                          <Input
                            type="number"
                            min={1}
                            value={form.vacancies}
                            onChange={(e) =>
                              set("vacancies")(
                                Math.max(1, Number(e.target.value)),
                              )
                            }
                          />
                        </Field>
                      </FieldCard>
                    ))}

                  {step === 3 && (
                    <>
                      <FieldCard title="Pay">
                        {!sk && (
                          <Field label="Pay type">
                            <SegmentedControl
                              options={C.PAY_STRUCTURES}
                              value={ps}
                              onChange={set("payStructure")}
                            />
                          </Field>
                        )}
                        <Field label="Currency">
                          <SearchableSelect
                            options={C.CURRENCIES.map((c) => c.code)}
                            value={form.currencies[0]}
                            placeholder="Currency"
                            onChange={(v) =>
                              setForm((f) => ({
                                ...f,
                                currencies: [v],
                                currencySymbol: C.CURRENCIES.find(
                                  (c) => c.code === v,
                                ).symbol,
                              }))
                            }
                          />
                        </Field>
                        {(sk || ["Salary Range", "Fixed"].includes(ps)) && (
                          <Field label={sk ? "Pay per" : "Salary unit"}>
                            <SegmentedControl
                              large={sk}
                              options={
                                sk ? loc(C.SKILLED_PAY_UNITS) : SALARY_UNITS
                              }
                              value={form.salaryUnit}
                              onChange={
                                sk
                                  ? (v) =>
                                    setForm((f) => ({
                                      ...f,
                                      salaryUnit: v,
                                      payStructure:
                                        v === "Negotiable"
                                          ? "Negotiable"
                                          : "Fixed",
                                    }))
                                  : set("salaryUnit")
                              }
                            />
                          </Field>
                        )}
                        {ps === "Salary Range" ? (
                          <div className="grid grid-cols-2 gap-4">
                            {Amt("Minimum", "salaryMin")}
                            {Amt("Maximum", "salaryMax")}
                          </div>
                        ) : ps === "Fixed" ? (
                          Amt("Amount", "fixedSalary")
                        ) : ps === "Hourly" ? (
                          Amt("Hourly rate", "hourlyRate")
                        ) : null}
                      </FieldCard>

                      <FieldCard
                        title={
                          sk ? "What do you provide?" : "Benefits & perks"
                        }
                        subtitle="Optional"
                      >
                        <Chips
                          opts={sk ? loc(C.SKILLED_FACILITIES) : C.ALL_PERKS}
                          value={sk ? k.facilities : form.perks}
                          onChange={sk ? setK("facilities") : set("perks")}
                        />
                      </FieldCard>

                      <FieldCard title="Timeline & contact">
                        <div className="grid sm:grid-cols-2 gap-4">
                          <Field
                            label="Start date"
                            optional
                            helper="Blank means immediately"
                          >
                            <Input
                              type="date"
                              value={form.jobStartDate}
                              onChange={ev("jobStartDate")}
                            />
                          </Field>
                          <Field label="Application deadline" optional>
                            <Input
                              type="date"
                              min={today}
                              value={form.applicationDeadline}
                              onChange={ev("applicationDeadline")}
                            />
                          </Field>
                        </div>
                        <Field label="Hiring urgency" optional>
                          <SegmentedControl
                            clearable
                            options={C.URGENCY_OPTIONS}
                            value={form.urgency}
                            onChange={set("urgency")}
                          />
                        </Field>
                        <Field label="How can applicants reach the team?">
                          <Chips
                            opts={loc(C.CONTACT_METHODS)}
                            value={form.contactMethods}
                            onChange={set("contactMethods")}
                          />
                        </Field>
                        {form.contactMethods.some((m) => m !== "in_app") && (
                          <Field
                            label="Phone number"
                            helper="Shown publicly on the job post"
                          >
                            <Input
                              type="tel"
                              value={form.contactPhone}
                              onChange={ev("contactPhone")}
                            />
                          </Field>
                        )}
                      </FieldCard>
                    </>
                  )}

                  {step === 4 && (
                    <>
                      {sk ? (
                        <FieldCard
                          title="Anything else workers should know?"
                          subtitle="Optional"
                        >
                          <textarea
                            rows={5}
                            className={TA}
                            value={form.description}
                            onChange={ev("description")}
                            placeholder="Work details, site rules, timings…"
                          />
                        </FieldCard>
                      ) : (
                        <DetailSectionsEditor
                          sections={form.detailSections}
                          onChange={set("detailSections")}
                        />
                      )}
                      <FieldCard title="Post language">
                        <SearchableSelect
                          options={C.LANGUAGES}
                          value={form.language}
                          onChange={set("language")}
                          placeholder="Select language"
                        />
                      </FieldCard>
                      <FieldCard title="Before you publish">
                        {issues.length ? (
                          <ul className="space-y-1.5">
                            {issues.map((m, i) => (
                              <li
                                key={i}
                                className="text-[13px] text-[#DC2626] flex items-center gap-1.5"
                              >
                                <AlertCircle size={13} className="shrink-0" />
                                {m}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[13.5px] text-[#0A0A0A] flex items-center gap-1.5">
                            <Check size={14} className="text-[#3B82F6]" />
                            All required details are filled. Check the preview,
                            then publish.
                          </p>
                        )}
                      </FieldCard>
                    </>
                  )}

                  {errs.length > 0 && (
                    <div className="flex gap-2 bg-red-50 border border-red-200 text-[#DC2626] text-[13px] font-medium px-4 py-3 rounded-xl">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <ul className="space-y-0.5">
                        {errs.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <aside className="hidden xl:block w-80 shrink-0 sticky top-20">
                  <LivePreviewCard
                    form={form}
                    companyName={resolvedCompanyName}
                    tip={STEPS[step - 1].tip}
                  />
                </aside>
              </div>

              <StickyFooter
                step={step}
                totalSteps={4}
                onSaveDraft={saveDraft}
                onBack={() => go(step - 1)}
                onNext={next}
                onPublish={publish}
                saving={busy === "save"}
                publishing={busy === "publish"}
                canPublish={!issues.length && !busy}
                publishNote={issues[0]}
              />
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
          <div className="w-7 h-7 border-[3px] border-black/15 border-t-[#3B82F6] rounded-full animate-spin" />
        </div>
      }
    >
      <AdminCreateJobInner />
    </Suspense>
  );
}