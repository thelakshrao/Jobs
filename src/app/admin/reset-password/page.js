"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
  updatePassword,
  signOut,
} from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import {
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import AdminAvatar from "@/images/adminavatar.png";
import Logo from "@/images/mainlogo.png";

const BRAND_BLUE = "#3B82F6";

export default function AdminResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
          <div className="w-7 h-7 border-[3px] border-black/15 border-t-[#3B82F6] rounded-full animate-spin" />
        </div>
      }
    >
      <AdminResetPasswordInner />
    </Suspense>
  );
}

function AdminResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oobCode = searchParams.get("oobCode");
  const isLinkFlow = !!oobCode;

  const [checking, setChecking] = useState(true);
  const [validCode, setValidCode] = useState(false);
  const [email, setEmail] = useState("");
  const [forcedFlow, setForcedFlow] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isLinkFlow) {
      verifyPasswordResetCode(auth, oobCode)
        .then((verifiedEmail) => {
          setEmail(verifiedEmail);
          setValidCode(true);
        })
        .catch(() => {
          setError("This reset link has expired or already been used.");
        })
        .finally(() => setChecking(false));
      return;
    }

    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.replace("/admin");
        return;
      }
      setEmail(user.email);
      setForcedFlow(true);
      setValidCode(true);
      setChecking(false);
    });
    return () => unsubscribe();
  }, [isLinkFlow, oobCode, router]);

  const validate = () => {
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return false;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (isLinkFlow) {
        await confirmPasswordReset(auth, oobCode, newPassword);
        setSuccess(true);
        setTimeout(() => router.replace("/admin"), 2000);
      } else {
        await updatePassword(auth.currentUser, newPassword);
        await updateDoc(doc(db, "admin_staff", auth.currentUser.uid), {
          mustResetPassword: false,
          updatedAt: new Date().toISOString(),
        });
        setSuccess(true);
        setTimeout(() => router.replace("/admin/dashboard"), 1200);
      }
    } catch (err) {
      console.error(err);
      if (err.code === "auth/requires-recent-login") {
        setError(
          "For security, please log in again before changing your password.",
        );
        await signOut(auth);
        setTimeout(() => router.replace("/admin"), 1500);
      } else if (err.code === "auth/weak-password") {
        setError("Password is too weak. Choose a stronger one.");
      } else {
        setError("Could not reset password. Please try again.");
      }
    } finally {
      setSubmitting(false);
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
              <KeyRound size={13} />
              Account Security
            </span>

            <h2 className="text-3xl xl:text-[34px] font-extrabold text-[#000000] leading-[1.15] tracking-tight mb-3">
              Reset your{" "}
              <span style={{ color: BRAND_BLUE }}>admin password.</span>
            </h2>

            <p className="text-sm text-black/75 font-medium leading-relaxed mb-5 max-w-xs">
              Protect internal employer records, candidate files, and approval
              workflows with a strong staff password.
            </p>

            <div className="space-y-2.5 text-xs font-bold text-[#000000]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} style={{ color: BRAND_BLUE }} />
                <span>Minimum 6 characters required</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} style={{ color: BRAND_BLUE }} />
                <span>Avoid reusing previous staff passwords</span>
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
                  New Password
                </h1>
                <p className="text-xs text-black/60 font-semibold mt-1 text-center break-all">
                  {validCode && email
                    ? `Set a new password for ${email}`
                    : "Choose a strong new password for your admin account"}
                </p>
              </div>

              {checking ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="w-6 h-6 border-2 border-black/15 border-t-[#3B82F6] rounded-full animate-spin" />
                  <p className="text-xs font-bold text-black/60">
                    Verifying reset link…
                  </p>
                </div>
              ) : !validCode ? (
                <div>
                  <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600">
                    {error}
                  </div>
                  <button
                    type="button"
                    onClick={() => router.replace("/admin")}
                    className="w-full py-3 rounded-xl text-sm font-extrabold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
                    style={{ backgroundColor: BRAND_BLUE }}
                  >
                    Back to Admin Login
                  </button>
                </div>
              ) : success ? (
                <div className="px-4 py-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 text-center">
                  Password updated successfully. Redirecting…
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {forcedFlow && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                      For security, you must set a new password before
                      continuing.
                    </div>
                  )}

                  {error && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-extrabold text-[#000000] uppercase tracking-wider mb-1.5 block">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/45"
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        required
                        autoComplete="new-password"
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
                        {showPassword ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-[#000000] uppercase tracking-wider mb-1.5 block">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/45"
                      />
                      <input
                        type={showConfirm ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        required
                        autoComplete="new-password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm font-semibold text-[#000000] bg-[#FCFCFA] border border-black/20 rounded-xl outline-none transition focus:bg-white focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/25"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((p) => !p)}
                        aria-label={
                          showConfirm ? "Hide password" : "Show password"
                        }
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-black/50 hover:text-[#000000]"
                      >
                        {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl text-sm font-extrabold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
                    style={{ backgroundColor: BRAND_BLUE }}
                  >
                    {submitting ? "Updating…" : "Update Password"}
                  </button>

                  {!forcedFlow && (
                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => router.replace("/admin")}
                        className="inline-flex items-center justify-center gap-1.5 text-xs font-bold hover:underline cursor-pointer"
                        style={{ color: BRAND_BLUE }}
                      >
                        <ArrowLeft size={13} />
                        Back to Admin Login
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
          <div className="hidden lg:flex lg:col-span-4 flex-col items-end text-right justify-start pt-3 pl-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-[#000000] text-[#FCFCFA] mb-4">
              Staff Access Policy
            </span>

            <h3 className="text-2xl xl:text-[28px] font-extrabold text-[#000000] leading-snug tracking-tight mb-3">
              Keep every workspace{" "}
              <span style={{ color: BRAND_BLUE }}>protected.</span>
            </h3>

            <p className="text-sm text-black/75 font-medium leading-relaxed mb-5 max-w-xs">
              Once your password is updated, you will be redirected straight to
              the control center with your active staff permissions.
            </p>

            <div className="bg-[#FCFCFA]/90 backdrop-blur-xs border border-black/15 rounded-2xl px-4 py-3 text-left max-w-xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000] mb-0.5">
                Security Notice
              </p>
              <p className="text-xs font-medium text-black/70 leading-relaxed">
                Authorized Jobs Abroad personnel only. Never share your admin
                credentials or reset links.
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