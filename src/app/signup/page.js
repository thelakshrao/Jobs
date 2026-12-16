"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IoPersonOutline, IoMailOutline, IoLockClosedOutline, IoCallOutline, IoShieldCheckmarkOutline } from "react-icons/io5";
import { createUserWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";
import { saveUser } from "@/lib/saveUser";
import AuthShell, { Field, Google, Item, SubmitButton } from "@/components/auth/AuthShell";

const steps = [
  ["Create your free account", "It takes about a minute. Just your name, email and a password."],
  ["Go Premium when you're ready", "A real career consultant is assigned to your case and gets to know you."],
  ["You study, we apply", "We search and apply for jobs every day until you have an interview call."],
];
const errors = {
  "auth/email-already-in-use": "This email is already registered. Try logging in.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/weak-password": "Password must be at least 6 characters.",
};
const fields = [
  ["fullName", { label: "Full Name", icon: IoPersonOutline, type: "text", placeholder: "Write your full name", required: true }],
  ["email", { label: "Email", icon: IoMailOutline, type: "email", placeholder: "Write your email address", required: true, hint: "We'll send updates about your job search here." }],
  ["phone", { label: <>Phone Number <span className="font-medium text-black/45 normal-case">(optional)</span></>, icon: IoCallOutline, type: "tel", placeholder: "Write your phone number", hint: "Your consultant may call you to understand your goals." }],
  ["password", { label: "Password", icon: IoLockClosedOutline, type: "password", placeholder: "Create a password", required: true, hint: "Use at least 6 characters." }],
  ["confirm", { label: "Confirm Password", icon: IoLockClosedOutline, type: "password", placeholder: "Write the same password again", required: true }],
];
const aside = {
  label: "How it works",
  lines: ["Stop struggling.", "Start working."],
  text: "Every skill has a place abroad. JobsAbroad gives you a personal consultant and a clear path from sign-up to interview.",
  body: (
    <>
      <ol className="mt-4 space-y-2.5">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-[11px] font-bold text-white">{i + 1}</span>
            <div>
              <p className="text-[13px] font-bold text-black">{title}</p>
              <p className="text-xs leading-relaxed text-black/65">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-xl bg-[#FCFCFA] px-4 py-2.5 text-xs font-medium text-black/80">100% money-back guarantee: if we don&apos;t deliver, you get a full refund.</p>
    </>
  ),
};
const legal = "font-semibold text-[#0A84FF] underline";

export default function Signup() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const { fullName, email, phone, password, confirm } = form;
    if (password !== confirm) return setError("Passwords do not match.");
    if (password.length < 6) return setError(errors["auth/weak-password"]);
    setLoading(true);
    let user;
    try {
      ({ user } = await createUserWithEmailAndPassword(auth, email, password));
    } catch (err) {
      setError(errors[err.code] || "Could not create account. Please try again.");
      return setLoading(false);
    }
    try {
      await updateProfile(user, { displayName: fullName });
      await setDoc(doc(db, "users", user.uid), { name: fullName, email, phone, createdAt: new Date().toISOString() });
    } catch (err) {
      console.error("Profile/Firestore update failed:", err);
    }
    setLoading(false);
    router.push("/dashboard");
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      const { user } = await signInWithPopup(auth, googleProvider);
      await saveUser(user, { phone: true });
      router.push("/dashboard");
    } catch {
      setError("Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell badge="Create account" title="Your global career" accent="starts here." intro="Fill in the details below to join JobsAbroad. It's free to sign up and takes about a minute." error={error} onSubmit={handleSubmit} step={0.07} aside={aside}>
      {fields.map(([key, props], i) => (
        <Item key={key} i={i + 3} step={0.07}>
          <Field {...props} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
        </Item>
      ))}
      <Item i={8} step={0.07} className="rounded-2xl border border-black/10 bg-white/70 px-4 py-3">
        <div className="flex items-start gap-2.5 text-[11px] leading-relaxed text-black/65">
          <IoShieldCheckmarkOutline size={16} className="mt-0.5 shrink-0 text-[#0A84FF]" />
          <p>We collect your name, email and phone number only to run your job search and contact you. We keep your details secure and protect them as carefully as we can. We never sell your data.</p>
        </div>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-black/80">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#0A84FF]" />
          <span>
            I have read and agree to the <Link href="/privacy" target="_blank" className={legal}>Privacy Policy</Link> and{" "}
            <Link href="/terms" target="_blank" className={legal}>Terms of Service</Link>.
          </span>
        </label>
      </Item>
      <Item i={9} step={0.07}><SubmitButton loading={loading}>Create Account</SubmitButton></Item>
      <Google i={10} step={0.07} onClick={handleGoogle} disabled={loading}>Sign up with Google</Google>
      <Item i={12} step={0.07} className="text-center text-xs text-black/60">
        Already have an account? <Link href="/login" className="font-semibold text-[#0A84FF] transition-colors hover:text-black">Login here</Link>
      </Item>
    </AuthShell>
  );
}