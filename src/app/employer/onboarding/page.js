"use client";
import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { IoCameraOutline, IoCheckmarkOutline, IoArrowForwardOutline, IoAlertCircleOutline } from "react-icons/io5";
import EmpNavbar from "@/employerComponets/EmpNavbar";
import PolicyPanel from "@/components/Policypanel";
import policyContent from "@/components/Policycontent";
import authAvatar from "@/images/login-team.png";
import { GLOBAL_DIAL_CODES, EMPLOYER_HIGHLIGHTS } from "@/employerComponets/employersGlobalData";

const INPUT = "w-full px-4 py-3 rounded-xl border border-[#EFEFEA] bg-[#FCFCFA] focus:bg-white text-sm text-black outline-none focus:border-[#3B82F6] transition-colors placeholder-[#8A8A86]";

function normalizeWebsite(raw = "") {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
}

function EmployerOnboardingInner() {
  const router = useRouter();
  const isSwitchMode = useSearchParams().get("mode") === "switch";
  const logoRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [prefilled, setPrefilled] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [policy, setPolicy] = useState(null);
  const [form, setForm] = useState({
    company: "", website: "", logoURL: "", firstName: "", lastName: "",
    email: "", phone: "", dialCode: "+91", dataConsent: false, termsConsent: false,
  });

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    return auth.onAuthStateChanged(async (user) => {
      if (!user) {
        router.replace("/employer");
        return;
      }
      try {
        const empSnap = await getDoc(doc(db, "employers", user.uid));
        if (empSnap.exists() && !isSwitchMode) {
          router.replace("/employer/dashboard");
          return;
        }
        if (empSnap.exists()) {
          const d = empSnap.data();
          setForm((f) => ({
            ...f,
            company: d.company || "", website: d.website || "", logoURL: d.logoURL || "",
            firstName: d.firstName || "", lastName: d.lastName || "",
            email: d.email || user.email || "", phone: d.phone || "", dialCode: d.dialCode || "+91",
          }));
          setPrefilled(true);
        } else {
          const userSnap = await getDoc(doc(db, "users", user.uid));
          const d = userSnap.exists() ? userSnap.data() : {};
          const parts = (d.name || user.displayName || "").trim().split(/\s+/);
          setForm((f) => ({
            ...f,
            firstName: d.firstName || parts[0] || "",
            lastName: d.lastName || parts.slice(1).join(" ") || "",
            email: d.email || user.email || "",
            phone: d.phone || d.phoneNumber || "",
            dialCode: d.dialCode || d.countryCode || "+91",
          }));
          setPrefilled(userSnap.exists());
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    });
  }, [isSwitchMode, router]);

  const handleLogoUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please upload an image file (PNG, JPG, WebP).");
    if (file.size > 3 * 1024 * 1024) return setError("Logo must be under 3 MB.");

    setError("");
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!data.secure_url) throw new Error("Upload failed");
      set("logoURL")(data.secure_url);
    } catch {
      setError("Logo upload failed. Try again.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const website = normalizeWebsite(form.website);
    if (!website) return setError("Please enter your company website.");

    setError("");
    setSubmitting(true);
    try {
      const empRef = doc(db, "employers", user.uid);
      const existing = await getDoc(empRef);
      const payload = {
        company: form.company.trim(),
        website,
        logoURL: form.logoURL || "",
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        dialCode: form.dialCode,
        dataConsent: form.dataConsent,
        termsConsent: form.termsConsent,
        updatedAt: new Date().toISOString(),
      };

      if (existing.exists()) {
        await updateDoc(empRef, payload);
        const { companyId = user.uid, companyRole = "Owner" } = existing.data();
        if (companyRole === "Owner" || companyRole === "Admin") {
          await setDoc(doc(db, "companies", companyId), { company: payload.company, website, logoURL: payload.logoURL, updatedAt: payload.updatedAt }, { merge: true });
        }
      } else {
        await setDoc(empRef, {
          ...payload,
          uid: user.uid,
          companyId: user.uid,
          companyRole: "Owner",
          verified: false,
          banned: false,
          status: "active",
          createdAt: new Date().toISOString(),
        });
        await setDoc(doc(db, "companies", user.uid), {
          company: payload.company,
          website,
          logoURL: payload.logoURL,
          verified: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      sessionStorage.removeItem("empLoggedOut");
      router.replace("/employer/dashboard");
    } catch {
      setError("Something went wrong while saving. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const initials = (form.company || "JA").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-[#FCFCFA]">
      <div className="fixed top-0 inset-x-0 h-20 bg-[#FCFCFA] z-40 pointer-events-none" />
      <div className="[&_header]:!bg-[#FCFCFA] [&_nav]:!bg-[#FCFCFA] [&_header]:!shadow-none [&_nav]:!shadow-none">
        <EmpNavbar />
      </div>

      <div className="max-w-5xl mx-auto pt-28 pb-14 px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Clean Onboarding Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EFEFEA] shadow-sm px-6 py-8 sm:px-8 sm:py-10">
            <h1 className="text-2xl sm:text-3xl font-bold text-black">
              {isSwitchMode ? "Update employer profile" : "Create an employer account"}
            </h1>

            <a href="/dashboard/jobs" className="inline-flex items-center gap-1.5 mt-2.5 mb-6 text-[#3B82F6] hover:text-black text-xs font-bold transition-colors">
              I&apos;m looking for a job <IoArrowForwardOutline size={14} />
            </a>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA]">
                <div className="relative shrink-0">
                  {form.logoURL ? (
                    <img src={form.logoURL} alt="Company logo" className="w-16 h-16 rounded-2xl object-cover bg-white border border-[#EFEFEA]" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center text-lg font-bold tracking-wider">
                      {initials}
                    </div>
                  )}
                  <button
                    type="button" onClick={() => logoRef.current?.click()} disabled={uploadingLogo} aria-label="Upload company logo"
                    className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#3B82F6] hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <IoCameraOutline size={14} />
                  </button>
                  <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-black">Company Logo</p>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {uploadingLogo ? "Uploading to Cloudinary…" : "Displayed on all your job listings (PNG/JPG, max 3 MB)."}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">Company name <span className="text-red-500">*</span></label>
                <input type="text" value={form.company} onChange={(e) => set("company")(e.target.value)} required placeholder="e.g. Acme Technologies" className={INPUT} />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">Company website <span className="text-red-500">*</span></label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280] text-sm select-none">https://</span>
                  <input type="text" value={form.website} onChange={(e) => set("website")(e.target.value)} required placeholder="yourcompany.com" className={`${INPUT} pl-[4.5rem]`} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[["firstName", "First name"], ["lastName", "Last name"]].map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-xs font-bold text-black mb-1.5">{label} <span className="text-red-500">*</span></label>
                    <input type="text" value={form[key]} onChange={(e) => set(key)(e.target.value)} required className={INPUT} />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Work email <span className="text-red-500">*</span>
                  <span className="font-normal text-[#6B7280] ml-1.5">(editable — use your company email if different)</span>
                </label>
                <input type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} required placeholder="hiring@yourcompany.com" className={INPUT} />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">Phone number <span className="text-red-500">*</span></label>
                <div className="flex rounded-xl border border-[#EFEFEA] bg-[#FCFCFA] focus-within:border-[#3B82F6] focus-within:bg-white overflow-hidden">
                  <select
                    value={form.dialCode} onChange={(e) => set("dialCode")(e.target.value)}
                    className="max-w-[130px] px-2.5 py-3 bg-transparent text-sm font-bold text-black border-r border-[#EFEFEA] outline-none cursor-pointer truncate"
                  >
                    {GLOBAL_DIAL_CODES.map(([flag, dial, name]) => (
                      <option key={flag + name} value={dial}>{flag} {dial} ({name})</option>
                    ))}
                  </select>
                  <input type="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} required placeholder="9876543210" className="flex-1 px-4 py-3 text-sm text-black bg-transparent outline-none placeholder-[#8A8A86]" />
                </div>
              </div>

              {[
                ["dataConsent", "I agree to receive relevant applicant CVs, contact details, and match alerts via email and phone."],
                ["termsConsent", <>I agree to the <button type="button" onClick={() => setPolicy("terms")} className="text-[#3B82F6] font-bold hover:underline cursor-pointer">Terms of Service</button> and <button type="button" onClick={() => setPolicy("privacy")} className="text-[#3B82F6] font-bold hover:underline cursor-pointer">Privacy Policy</button>.</>],
              ].map(([key, label]) => (
                <label key={key} className="flex items-start gap-2.5 cursor-pointer pt-0.5">
                  <input type="checkbox" checked={form[key]} onChange={(e) => set(key)(e.target.checked)} className="mt-0.5 w-4 h-4 accent-black shrink-0 cursor-pointer" />
                  <span className="text-xs text-[#4A4A48] leading-relaxed">{label}</span>
                </label>
              ))}

              {error && <p className="text-xs font-bold text-red-600">{error}</p>}

              <button
                type="submit" disabled={!form.termsConsent || submitting || uploadingLogo}
                className="w-full py-3.5 rounded-full text-sm font-bold text-white bg-[#3B82F6] hover:bg-black transition-colors disabled:bg-[#EFEFEA] disabled:text-[#8A8A86] disabled:cursor-not-allowed cursor-pointer mt-2"
              >
                {submitting ? "Saving…" : "Continue to Employer Dashboard"}
              </button>
            </form>
          </div>

          {/* Right: Visual Panel + Notes */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 flex flex-col justify-between bg-white rounded-3xl border border-[#EFEFEA] p-6 sm:p-8 overflow-hidden">
            <div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#3B82F6]/10 text-[#3B82F6]">
                Employer Workspace
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-black mt-3 leading-snug">
                Hire verified global talent, faster.
              </h2>

              <div className="mt-4 space-y-2.5">
                {prefilled && (
                  <div className="flex items-start gap-2 text-xs font-semibold text-[#3B82F6] bg-[#3B82F6]/10 rounded-xl px-3.5 py-2.5">
                    <IoCheckmarkOutline size={16} className="shrink-0 mt-0.5" />
                    <span>{isSwitchMode ? "Loaded your existing employer details." : "Imported from your profile — you can customize your work email on the left."}</span>
                  </div>
                )}

                <div className="flex items-start gap-2 text-xs text-[#4A4A48] bg-[#FCFCFA] border border-[#EFEFEA] rounded-xl px-3.5 py-2.5 leading-relaxed">
                  <IoAlertCircleOutline size={16} className="text-black shrink-0 mt-0.5" />
                  <span>After submission, our team reviews your company details. Job posting unlocks once <b className="text-black">verified</b>.</span>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex my-6 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-4 items-center justify-center">
              <img
                src={authAvatar.src || authAvatar}
                alt="Hiring team"
                className="w-full max-h-64 object-contain"
              />
            </div>

            <div className="hidden lg:grid grid-cols-2 gap-3 pt-4 border-t border-[#EFEFEA]">
              {EMPLOYER_HIGHLIGHTS.map(([title, desc]) => (
                <div key={title}>
                  <p className="text-xs font-bold text-black">{title}</p>
                  <p className="text-[11px] text-[#6B7280] mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <PolicyPanel content={policy ? policyContent[policy] : null} onClose={() => setPolicy(null)} />
    </div>
  );
}

export default function EmployerOnboarding() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]"><div className="w-6 h-6 border-2 border-[#3B82F6] border-t-transparent rounded-full animate-spin" /></div>}>
      <EmployerOnboardingInner />
    </Suspense>
  );
}