"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IoPersonOutline, IoMailOutline, IoLockClosedOutline,
  IoEyeOffOutline, IoEyeOutline, IoCallOutline, IoClose,
} from "react-icons/io5";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, sendPasswordResetEmail, updateProfile,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";

const INPUT_WRAP = "flex items-center gap-3 bg-[#FCFCFA] border border-[#EFEFEA] rounded-full px-4 py-3 focus-within:border-[#3B82F6] focus-within:bg-white transition-all";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

const AUTH_ERRORS = {
  "auth/email-already-in-use": "This email is already registered. Try logging in instead.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/weak-password": "Password must be at least 6 characters.",
};

export default function EmployerAuthModal({ open, onClose, onAuthed }) {
  const [mode, setMode] = useState("signup");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [msg, setMsg] = useState({ error: "", success: "" });
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const isSignup = mode === "signup";
  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const switchMode = (m) => {
    setMode(m);
    setMsg({ error: "", success: "" });
    setForm((f) => ({ ...f, password: "", confirm: "" }));
  };

  const syncUser = (user, extra = {}) =>
    setDoc(
      doc(db, "users", user.uid),
      { name: user.displayName || extra.name || "", email: user.email || "", phone: extra.phone || user.phoneNumber || "", createdAt: new Date().toISOString() },
      { merge: true }
    ).catch(() => { });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ error: "", success: "" });

    if (isSignup) {
      if (form.password !== form.confirm) return setMsg({ error: "Passwords do not match.", success: "" });
      if (form.password.length < 6) return setMsg({ error: "Password must be at least 6 characters.", success: "" });
    }

    setLoading(true);
    try {
      const cred = isSignup
        ? await createUserWithEmailAndPassword(auth, form.email, form.password)
        : await signInWithEmailAndPassword(auth, form.email, form.password);

      if (isSignup) {
        await updateProfile(cred.user, { displayName: form.name });
        await syncUser(cred.user, { name: form.name, phone: form.phone });
      }
      onAuthed(cred.user);
    } catch (err) {
      setMsg({ error: isSignup ? (AUTH_ERRORS[err.code] || "Could not create account. Try again.") : "Invalid email or password.", success: "" });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setMsg({ error: "", success: "" });
    setLoading(true);
    try {
      const { user } = await signInWithPopup(auth, googleProvider);
      await syncUser(user);
      onAuthed(user);
    } catch {
      setMsg({ error: "Google sign-in failed. Please try again.", success: "" });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!form.email) return setMsg({ error: "Enter your email above first, then click Forgot password.", success: "" });
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, form.email);
      setMsg({ error: "", success: "Password reset email sent! Check your inbox." });
    } catch {
      setMsg({ error: "Could not send reset email.", success: "" });
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    ...(isSignup ? [{ key: "name", label: "Full Name", type: "text", ph: "Enter your full name", Icon: IoPersonOutline, req: true }] : []),
    { key: "email", label: "Email", type: "email", ph: isSignup ? "you@company.com" : "Enter your email", Icon: IoMailOutline, req: true },
    ...(isSignup ? [{ key: "phone", label: "Phone Number", type: "tel", ph: "+91 9876543210", Icon: IoCallOutline, req: true }] : []),
    { key: "password", label: "Password", type: showPwd ? "text" : "password", ph: isSignup ? "Create a password" : "Enter your password", Icon: IoLockClosedOutline, req: true, toggle: true },
    ...(isSignup ? [{ key: "confirm", label: "Confirm Password", type: showPwd ? "text" : "password", ph: "Confirm your password", Icon: IoLockClosedOutline, req: true }] : []),
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-100 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md bg-white border border-[#EFEFEA] rounded-3xl shadow-2xl px-6 py-8 sm:px-8 max-h-[90vh] overflow-y-auto"
        >
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center text-black hover:border-black transition-colors cursor-pointer"
          >
            <IoClose size={18} />
          </button>

          <h2 className="text-2xl font-bold text-black mb-1">
            {isSignup ? "Create your account" : "Welcome back"}
          </h2>
          <p className="text-[#4A4A48] text-sm mb-6">
            {isSignup ? "One account works for both applying to jobs and hiring." : "Log in to continue to your employer dashboard."}
          </p>

          {msg.error && <p className="text-red-600 text-xs font-semibold mb-4 bg-red-50 border border-red-200 rounded-2xl px-4 py-2.5">{msg.error}</p>}
          {msg.success && <p className="text-green-700 text-xs font-semibold mb-4 bg-green-50 border border-green-200 rounded-2xl px-4 py-2.5">{msg.success}</p>}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {fields.map(({ key, label, type, ph, Icon, req, toggle }) => (
              <div key={key}>
                <label className="block text-black text-xs font-bold mb-1.5">{label}</label>
                <div className={INPUT_WRAP}>
                  <Icon className="text-[#4A4A48] shrink-0" size={17} />
                  <input
                    type={type} value={form[key]} onChange={setField(key)} required={req} placeholder={ph}
                    className="flex-1 bg-transparent text-sm text-black outline-none placeholder-[#8A8A86]"
                  />
                  {toggle && (
                    <button type="button" onClick={() => setShowPwd((s) => !s)} className="text-[#4A4A48] hover:text-black cursor-pointer">
                      {showPwd ? <IoEyeOutline size={17} /> : <IoEyeOffOutline size={17} />}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {!isSignup && (
              <div className="flex justify-end">
                <button type="button" onClick={handleReset} className="text-[#3B82F6] text-xs font-bold hover:underline cursor-pointer">
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit" disabled={loading}
              className="w-full bg-[#3B82F6] hover:bg-black text-white font-bold text-sm py-3.5 rounded-full transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Please wait..." : isSignup ? "Create Account & Continue" : "Login & Continue"}
            </button>

            <div className="flex items-center gap-3 py-0.5">
              <div className="flex-1 h-px bg-[#EFEFEA]" />
              <span className="text-[#6B7280] text-xs">or continue with</span>
              <div className="flex-1 h-px bg-[#EFEFEA]" />
            </div>

            <button
              type="button" onClick={handleGoogle} disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-[#FCFCFA] hover:bg-[#EFEFEA] border border-[#EFEFEA] rounded-full py-3 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <GoogleIcon />
              <span className="text-black text-sm font-bold">{isSignup ? "Sign up with Google" : "Continue with Google"}</span>
            </button>

            <p className="text-center text-[#4A4A48] text-xs pt-1">
              {isSignup ? "Already have an account? " : "New here? "}
              <button type="button" onClick={() => switchMode(isSignup ? "login" : "signup")} className="text-[#3B82F6] font-bold hover:underline cursor-pointer">
                {isSignup ? "Log in" : "Create an account"}
              </button>
            </p>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}