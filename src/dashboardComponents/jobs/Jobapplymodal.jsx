"use client";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { auth, db } from "@/lib/firebase";
import {
  doc, getDoc, setDoc, addDoc, updateDoc, increment,
  collection, query, where, getDocs,
} from "firebase/firestore";
import {
  X, MapPin, User, Mail, Phone, FileText, Eye, Pencil, Flag, CheckCircle2, Upload,
} from "lucide-react";
import { uploadResumePdf } from "@/lib/cloudinary";
import PolicyPanel from "@/components/Policypanel";
import policyContent from "@/components/Policycontent";

const BLUE = "#3B82F6";

const CONTACT_FIELDS = [
  { key: "name", icon: User, label: "Full Name", ph: "Your full name", req: true },
  { key: "email", icon: Mail, label: "Email", ph: "Your email", req: true },
  { key: "phone", icon: Phone, label: "Phone Number", ph: "+91 9876543210", req: true },
  { key: "location", icon: MapPin, label: "Location", ph: "City, Country", req: false },
];

export default function JobApplyModal({ job, onClose, onApplied }) {
  const [profile, setProfile] = useState(null);
  const [contact, setContact] = useState({ name: "", email: "", phone: "", location: "" });
  const [resume, setResume] = useState({ url: "", name: "" });
  const [state, setState] = useState({ uploading: false, submitting: false, applied: false, already: false, editing: false, mounted: false });
  const [error, setError] = useState("");
  const [policy, setPolicy] = useState(null);

  const patch = (obj) => setState((s) => ({ ...s, ...obj }));

  useEffect(() => {
    patch({ mounted: true });
    const user = auth.currentUser;
    if (!user) return;

    (async () => {
      const dup = await getDocs(query(collection(db, "applications"), where("jobId", "==", job.id), where("applicantUid", "==", user.uid)));
      if (!dup.empty) return patch({ already: true });

      const snap = await getDoc(doc(db, "users", user.uid));
      const d = snap.exists() ? snap.data() : {};
      const fullPhone = [d.countryCode, d.phone].filter(Boolean).join(" ").trim();
      const loc = [d.city, d.state, d.country].filter(Boolean).join(", ") || d.location || "";

      setProfile(d);
      setContact({
        name: d.name || "",
        email: d.email || user.email || "",
        phone: fullPhone,
        location: loc,
      });
      setResume({
        url: d.resumeURL || d.resume?.url || "",
        name: d.resume?.name || "Resume from profile",
      });
      if (!fullPhone) patch({ editing: true });
    })();
  }, [job.id]);

  const handleUpload = async (file) => {
    if (!file) return;
    setError("");
    patch({ uploading: true });
    try {
      const res = await uploadResumePdf(file);
      setResume({ url: res.url, name: file.name });
    } catch {
      setError("Resume upload failed. Please try again.");
    } finally {
      patch({ uploading: false });
    }
  };

  const handleSubmit = async () => {
    const user = auth.currentUser;
    if (!user || state.submitting) return;

    const cleanPhone = contact.phone.replace(/\s+/g, " ").trim();
    if (!contact.name.trim() || !contact.email.trim()) {
      patch({ editing: true });
      return setError("Name and email are required.");
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      patch({ editing: true });
      return setError("Phone number is compulsory to attach with your application.");
    }

    setError("");
    patch({ submitting: true });
    try {
      const dup = await getDocs(query(collection(db, "applications"), where("jobId", "==", job.id), where("applicantUid", "==", user.uid)));
      if (!dup.empty) return patch({ already: true, submitting: false });

      await addDoc(collection(db, "applications"), {
        jobId: job.id,
        jobTitle: job.title,
        companyName: job.companyName || "",
        employerUid: job.employerUid || "",
        companyId: job.companyId || job.employerUid || "",
        applicantUid: user.uid,
        applicantName: contact.name.trim(),
        applicantEmail: contact.email.trim(),
        applicantPhone: cleanPhone,
        applicantLocation: contact.location.trim(),
        applicantPhotoURL: profile?.photoURL || "",
        applicantSlug: profile?.slug || "",
        resumeURL: resume.url || "",
        location: job.location || "",
        status: "Applied",
        appliedAt: new Date(),
      });

      if (!profile?.phone) {
        setDoc(doc(db, "users", user.uid), { phone: cleanPhone }, { merge: true }).catch(() => { });
      }
      updateDoc(doc(db, "jobs", job.id), { applicants: increment(1) }).catch(() => { });

      patch({ applied: true });
      setTimeout(() => {
        onApplied?.();
        onClose();
      }, 1600);
    } catch {
      setError("Submission failed. Please try again.");
    } finally {
      patch({ submitting: false });
    }
  };

  if (!state.mounted) return null;

  const jobLoc = [job.location, job.targetCountry].filter(Boolean).join(", ");

  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50" style={{ zIndex: 99999 }} onClick={onClose}>
      <div
        className="w-full sm:max-w-lg bg-[#FCFCFA] rounded-t-3xl sm:rounded-3xl border border-[#EFEFEA] flex flex-col overflow-hidden"
        style={{ maxHeight: "92vh", boxShadow: "0 -8px 40px rgba(0,0,0,0.22)", zIndex: 100000 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#D4D4CE] rounded-full mx-auto mt-3 sm:hidden shrink-0" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#EFEFEA] bg-white shrink-0">
          <div>
            <p className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-0.5">Applying to</p>
            <h2 className="text-base font-extrabold text-black leading-snug">
              {job.title}
              {job.companyName && <span style={{ color: BLUE }}> · {job.companyName}</span>}
            </h2>
            {jobLoc && (
              <p className="text-xs font-semibold text-[#4A4A48] mt-0.5 flex items-center gap-1">
                <MapPin size={11} className="text-black" /> {jobLoc}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black cursor-pointer ml-3">
            <X size={16} className="text-black" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {state.applied || state.already ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <CheckCircle2 size={50} style={{ color: state.applied ? "#16a34a" : BLUE }} />
              <p className="text-xl font-extrabold text-black">{state.applied ? "Application Sent!" : "Already Applied"}</p>
              <p className="text-sm font-medium text-[#4A4A48]">
                {state.applied ? `Your application has been submitted to ${job.companyName || "the employer"}.` : "You've already applied to this job."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {error && (
                <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="rounded-2xl border border-[#EFEFEA] bg-white overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EFEFEA] bg-[#FCFCFA]">
                  <p className="text-xs font-bold text-[#4A4A48] uppercase tracking-wider">Contact Information</p>
                  <button
                    type="button"
                    onClick={() => patch({ editing: !state.editing })}
                    className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border border-[#EFEFEA] bg-white hover:border-black transition-colors cursor-pointer text-black"
                  >
                    <Pencil size={11} /> {state.editing ? "Done" : "Edit"}
                  </button>
                </div>

                {CONTACT_FIELDS.map(({ key, icon: Icon, label, ph, req }) => (
                  <div key={key} className="flex items-center gap-3 px-4 py-2.5 border-b border-[#EFEFEA] last:border-0">
                    <Icon size={14} className="text-[#4A4A48] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider mb-0.5">
                        {label} {req && <span className="text-red-500">*</span>}
                      </p>
                      {state.editing ? (
                        <input
                          value={contact[key]}
                          onChange={(e) => setContact((c) => ({ ...c, [key]: e.target.value }))}
                          placeholder={ph}
                          className="w-full text-sm font-bold text-black outline-none border-b border-[#EFEFEA] focus:border-[#3B82F6] bg-transparent pb-0.5"
                        />
                      ) : (
                        <p className={`text-sm font-bold truncate ${contact[key] ? "text-black" : "text-red-500"}`}>
                          {contact[key] || (req ? "Required — click Edit to add" : "—")}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#EFEFEA] bg-white overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EFEFEA] bg-[#FCFCFA]">
                  <p className="text-xs font-bold text-[#4A4A48] uppercase tracking-wider">Resume</p>
                  <div className="flex items-center gap-2">
                    {resume.url && (
                      <a href={resume.url} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border border-[#EFEFEA] bg-white hover:border-black text-black">
                        <Eye size={11} /> View
                      </a>
                    )}
                    <label className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border border-[#EFEFEA] bg-white hover:border-black text-black cursor-pointer">
                      <Pencil size={11} /> {resume.url ? "Replace" : "Upload"}
                      <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>

                {resume.url ? (
                  <div className="px-4 py-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[#3B82F6]/10">
                      <FileText size={18} style={{ color: BLUE }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-black truncate">{resume.name}</p>
                      <p className="text-xs font-medium text-[#6B7280]">
                        Attached with {contact.phone || "your contact details"}
                      </p>
                    </div>
                    {state.uploading && <span className="text-xs font-bold" style={{ color: BLUE }}>Uploading…</span>}
                  </div>
                ) : (
                  <label className="flex items-center gap-3 px-4 py-4 cursor-pointer hover:bg-[#FCFCFA]">
                    <div className="w-9 h-9 rounded-xl border border-dashed border-[#D4D4CE] flex items-center justify-center shrink-0">
                      <Upload size={16} className="text-[#6B7280]" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-black">Upload resume</p>
                      <p className="text-xs font-medium text-[#6B7280]">PDF or Word file</p>
                    </div>
                    {state.uploading && <span className="text-xs font-bold ml-auto" style={{ color: BLUE }}>Uploading…</span>}
                    <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        {!state.applied && !state.already && (
          <div className="px-5 pb-6 pt-3 border-t border-[#EFEFEA] bg-white shrink-0 flex flex-col gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={state.submitting || state.uploading}
              className="w-full py-3.5 rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#3B82F6] hover:bg-black transition-colors cursor-pointer disabled:opacity-60"
            >
              {state.submitting ? "Submitting…" : "Submit Application ✓"}
            </button>

            <button type="button" className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#4A4A48] hover:text-black py-0.5 cursor-pointer">
              <Flag size={12} /> Report an issue with this job
            </button>

            <p className="text-[11px] font-medium text-[#6B7280] text-center leading-relaxed">
              By applying you agree to our{" "}
              <button type="button" onClick={() => setPolicy("terms")} className="underline font-bold text-black hover:text-[#3B82F6] cursor-pointer">
                Terms of Service
              </button>{" "}
              and{" "}
              <button type="button" onClick={() => setPolicy("privacy")} className="underline font-bold text-black hover:text-[#3B82F6] cursor-pointer">
                Privacy Policy
              </button>
              . Your information may be shared with the employer.
            </p>
          </div>
        )}
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        <PolicyPanel content={policy ? policyContent[policy] : null} onClose={() => setPolicy(null)} />
      </div>
    </div>,
    document.body
  );
}