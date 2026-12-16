"use client";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { IoLockClosedOutline, IoChevronBackOutline } from "react-icons/io5";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { collection, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import AuthShell, { AuthSpinner, Field, Item, PrivacyNote, SubmitButton } from "@/components/auth/AuthShell";

function ResetPasswordInner() {
  const oobCode = useSearchParams().get("oobCode");
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!oobCode) return setChecking(false);
    let cancelled = false;
    (async () => {
      try {
        const email = await verifyPasswordResetCode(auth, oobCode);
        if (cancelled) return;
        const snap = await getDocs(query(collection(db, "admin_staff"), where("email", "==", email)));
        if (!snap.empty) return router.replace(`/admin/reset-password?oobCode=${encodeURIComponent(oobCode)}`);
      } catch (err) {
        console.error("Admin check failed:", err);
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [oobCode, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!oobCode) return setError("Invalid or expired reset link.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setLoading(true);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setMessage("Password successfully updated! Redirecting to login...");
      setTimeout(() => router.push("/login"), 3000);
    } catch {
      setError("Failed to update password. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  if (checking) return <AuthSpinner />;

  const common = { icon: IoLockClosedOutline, type: "password", required: true, autoComplete: "new-password" };

  return (
    <AuthShell badge="Reset password" title="Fresh start." accent="Set a new password." intro="Choose a strong new password to get back into your account and continue your job search." error={error} message={message} onSubmit={handleSubmit}>
      <Item i={3}>
        <Field {...common} label="New Password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Item>
      <Item i={4}>
        <Field {...common} label="Confirm Password" placeholder="Re-enter your new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Item>
      <Item i={5} className="pt-1"><SubmitButton loading={loading} busy="Updating...">Update Password</SubmitButton></Item>
      <Item i={6} className="pt-1 text-center">
        <Link href="/login" className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0A84FF] transition-colors hover:text-black">
          <IoChevronBackOutline size={14} /> Back to Log In
        </Link>
      </Item>
      <PrivacyNote i={7} />
    </AuthShell>
  );
}

export default function ResetPassword() {
  return (
    <Suspense fallback={<AuthSpinner />}>
      <ResetPasswordInner />
    </Suspense>
  );
}