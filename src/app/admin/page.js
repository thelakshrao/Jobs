"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  Activity,
} from "lucide-react";
import AdminAvatar from "@/images/adminavatar.png";
import Logo from "@/images/mainlogo.png";

const BRAND_BLUE = "#3B82F6";

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);

  const resolveEmail = async (input) => {
    if (input.includes("@")) return input.trim();
    const q = query(
      collection(db, "admin_staff"),
      where("employee_id", "==", input.trim()),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data().email || null;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setResetSent(false);

    if (!identifier.trim() || !password) {
      setError("Please enter your email/employee ID and password.");
      return;
    }

    setLoading(true);
    try {
      const email = await resolveEmail(identifier);
      if (!email) {
        setError("No admin account found for that ID.");
        setLoading(false);
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;

      if (!cred.user.emailVerified) {
        await signOut(auth);
        setError(
          "Please verify your email first. Check your inbox for the verification link.",
        );
        setLoading(false);
        return;
      }

      const staffSnap = await getDoc(doc(db, "admin_staff", uid));
      if (!staffSnap.exists()) {
        await signOut(auth);
        setError("This account does not have admin access.");
        setLoading(false);
        return;
      }

      const staffData = staffSnap.data();
      if (staffData.status !== "active") {
        await signOut(auth);
        setError("This admin account is suspended. Contact the super admin.");
        setLoading(false);
        return;
      }

      if (staffData.mustResetPassword) {
        router.replace("/admin/reset-password");
        return;
      }

      router.replace("/admin/dashboard");
    } catch (err) {
      console.error("Admin login error:", err);
      if (err.code === "permission-denied") {
        setError(
          "Server permission error. Check Firestore rules for admin_staff.",
        );
      } else if (
        err.code === "auth/wrong-password" ||
        err.code === "auth/invalid-credential"
      ) {
        setError("Incorrect password. Please try again.");
      } else if (err.code === "auth/user-not-found") {
        setError("No account found with that email.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait a moment and try again.");
      } else {
        setError("Login failed. Please try again.");
      }
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setResetSent(false);
    if (!identifier.trim()) {
      setError("Enter your email or employee ID above first.");
      return;
    }
    try {
      const email = await resolveEmail(identifier);
      if (!email) {
        setError("No admin account found for that ID.");
        return;
      }
      await sendPasswordResetEmail(auth, email, {
        url: `${window.location.origin}/admin/reset-password`,
        handleCodeInApp: true,
      });
      setResetSent(true);
    } catch (err) {
      console.error(err);
      if (err.code === "permission-denied") {
        setError(
          "Server permission error. Check Firestore rules for admin_staff.",
        );
      } else if (err.code === "auth/too-many-requests") {
        setError(
          "Too many reset attempts. Please wait 15-30 minutes and try again.",
        );
      } else if (
        err.code === "auth/invalid-continue-uri" ||
        err.code === "auth/unauthorized-continue-uri"
      ) {
        setError("This domain isn't authorized for password reset redirects.");
      } else {
        setError(
          `Could not send reset email (${err.code || "unknown error"}).`,
        );
      }
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#FCFCFA] text-[#000000] overflow-hidden flex flex-col justify-between">
      <div className="w-full h-1.5 bg-[#000000]" />
      <header className="relative z-20 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-6 flex items-center justify-between">
        <img src={Logo.src} alt="Jobs Abroad" className="h-9 w-auto" />

        <div className="hidden sm:flex items-center gap-2 bg-[#FCFCFA]/90 backdrop-blur-xs border border-black/15 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#000000]">
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: BRAND_BLUE }}
          />
          Internal Operations Portal
        </div>
      </header>
      <main className="relative z-20 flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-4 pb-44 lg:pb-52 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="hidden lg:flex lg:col-span-4 flex-col justify-start pt-3 pr-4">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full w-fit mb-4"
              style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
            >
              <Activity size={13} />
              Operations Desk
            </span>

            <h2 className="text-3xl xl:text-[34px] font-extrabold text-[#000000] leading-[1.15] tracking-tight mb-3">
              Run the platform.{" "}
              <span style={{ color: BRAND_BLUE }}>Not just watch it.</span>
            </h2>

            <p className="text-sm text-black/75 font-medium leading-relaxed mb-5 max-w-xs">
              Verify employer listings, review candidate profiles, and keep
              global hiring pipelines moving smoothly from one workspace.
            </p>

            <div className="space-y-2.5 text-xs font-bold text-[#000000]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} style={{ color: BRAND_BLUE }} />
                <span>Real-time employer &amp; job approvals</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} style={{ color: BRAND_BLUE }} />
                <span>Skilled &amp; white-collar applicant tracking</span>
              </div>
            </div>
          </div>
          <div className="col-span-1 lg:col-span-4 flex flex-col items-center">
            <div className="w-full max-w-[390px] bg-white/95 backdrop-blur-md rounded-3xl shadow-xl shadow-black/5 border border-black/15 p-7 sm:p-8">
              <div className="flex flex-col items-center mb-6">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                  style={{ backgroundColor: "#3B82F61A" }}
                >
                  <ShieldCheck size={23} style={{ color: BRAND_BLUE }} />
                </div>
                <h1 className="text-2xl font-extrabold text-[#000000] tracking-tight">
                  Admin Login
                </h1>
                <p className="text-xs text-black/60 font-semibold mt-1 text-center">
                  Sign in with your Jobs Abroad staff credentials
                </p>
              </div>

              {error && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600">
                  {error}
                </div>
              )}
              {resetSent && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                  Password reset email sent. Check your inbox.
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="text-[11px] font-extrabold text-[#000000] uppercase tracking-wider mb-1.5 block">
                    Email or Employee ID
                  </label>
                  <div className="relative">
                    <Mail
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/45"
                    />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@thejobsabroad.com or JA-0001"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm font-semibold text-[#000000] bg-[#FCFCFA] border border-black/20 rounded-xl outline-none transition focus:bg-white focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/25"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-extrabold text-[#000000] uppercase tracking-wider">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs font-bold hover:underline"
                      style={{ color: BRAND_BLUE }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/45"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 text-sm font-semibold text-[#000000] bg-[#FCFCFA] border border-black/20 rounded-xl outline-none transition focus:bg-white focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-black/50 hover:text-[#000000]"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-extrabold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
                  style={{ backgroundColor: BRAND_BLUE }}
                >
                  {loading ? "Signing in…" : "Enter Control Center"}
                </button>
              </form>
            </div>
          </div>
          <div className="hidden lg:flex lg:col-span-4 flex-col items-end text-right justify-start pt-3 pl-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-[#000000] text-[#FCFCFA] mb-4">
              Team Guidelines
            </span>

            <h3 className="text-2xl xl:text-[28px] font-extrabold text-[#000000] leading-snug tracking-tight mb-3">
              Every placement starts with{" "}
              <span style={{ color: BRAND_BLUE }}>our team.</span>
            </h3>

            <p className="text-sm text-black/75 font-medium leading-relaxed mb-5 max-w-xs">
              Log in with your assigned staff ID to manage daily support
              tickets, employer onboarding, and candidate verifications.
            </p>

            <div className="bg-[#FCFCFA]/90 backdrop-blur-xs border border-black/15 rounded-2xl px-4 py-3 text-left max-w-xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000] mb-0.5">
                Security Notice
              </p>
              <p className="text-xs font-medium text-black/70 leading-relaxed">
                Authorized Jobs Abroad personnel only. All admin sessions and
                approvals are logged.
              </p>
            </div>
          </div>
        </div>
      </main>
      <div className="pointer-events-none select-none fixed inset-x-0 bottom-0 z-10 flex justify-center px-2 sm:px-6">
        <img
          src={AdminAvatar.src}
          alt="Jobs Abroad admin team working at desks and arriving at the office"
          className="w-full min-w-[1080px] h-auto max-h-[46vh] xl:max-h-[54vh] object-contain object-bottom"
        />
      </div>
      <footer className="relative z-20 w-full text-center pb-2 pointer-events-none">
        <span className="inline-block bg-[#FCFCFA]/95 px-3 py-0.5 rounded-full text-[11px] font-bold text-black/60">
          © 2026 Jobs Abroad • Internal Staff Portal
        </span>
      </footer>
    </div>
  );
}