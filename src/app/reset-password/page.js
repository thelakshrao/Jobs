"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import logo3 from "@/images/mainlogo.png";
import authAvatar from "@/images/login-team.png";
import {
  IoLockClosedOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoChevronBackOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { FiArrowRight } from "react-icons/fi";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { collection, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const BRAND_BLUE = "#0A84FF";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.52, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] },
  }),
};

const offers = [
  "A dedicated 1:1 career consultant, just for you",
  "We search and apply for jobs on your behalf",
  "Direct referrals that lead to real interview calls",
  "100% money-back guarantee if we don't deliver",
];

const inputClass =
  "flex items-center gap-3 rounded-full border border-black/15 bg-white px-4 py-2.5 transition-colors focus-within:border-[#0A84FF]";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const oobCode = searchParams.get("oobCode");

  const [checkingAccountType, setCheckingAccountType] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!oobCode) {
      setCheckingAccountType(false);
      return;
    }

    let cancelled = false;

    verifyPasswordResetCode(auth, oobCode)
      .then(async (email) => {
        if (cancelled) return;
        try {
          const q = query(
            collection(db, "admin_staff"),
            where("email", "==", email),
          );
          const snap = await getDocs(q);
          if (!snap.empty) {
            router.replace(
              `/admin/reset-password?oobCode=${encodeURIComponent(oobCode)}`,
            );
            return;
          }
        } catch (err) {
          console.error("Admin check failed:", err);
        }
        if (!cancelled) setCheckingAccountType(false);
      })
      .catch(() => {
        if (!cancelled) setCheckingAccountType(false);
      });

    return () => {
      cancelled = true;
    };
  }, [oobCode, router]);

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!oobCode) {
      setError("Invalid or expired reset link.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setMessage("Password successfully updated! Redirecting to login...");
      setTimeout(() => router.push("/login"), 3000);
    } catch (err) {
      setError("Failed to update password. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  if (checkingAccountType) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FCFCFA]">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-[#0A84FF]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-[#FCFCFA] font-sans text-black">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-6 sm:px-8 lg:px-10">
        <header>
          <Link href="/" className="inline-block">
            <Image
              src={logo3}
              alt="Jobs Abroad"
              width={140}
              height={44}
              priority
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>
        </header>

        <main className="grid flex-1 grid-cols-1 items-center gap-8 py-5 md:grid-cols-2 md:gap-8 lg:gap-14">
          <motion.div
            initial="hidden"
            animate="visible"
            className="mx-auto w-full max-w-sm"
          >
            <motion.span
              custom={0}
              variants={fadeUp}
              className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-3 py-1 text-[11px] font-bold tracking-wider text-black uppercase"
            >
              <span className="h-2 w-2 rounded-full bg-[#0A84FF]" />
              Reset password
            </motion.span>

            <motion.h1
              custom={1}
              variants={fadeUp}
              className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.6rem,3.6vw,2.25rem)] leading-[1.08] font-normal tracking-tight text-black"
            >
              Fresh start.{" "}
              <span className="text-[#0A84FF]">Set a new password.</span>
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-2.5 mb-5 text-[13px] leading-relaxed text-black/70"
            >
              Choose a strong new password to get back into your account and
              continue your job search.
            </motion.p>

            {error && (
              <motion.p
                custom={0}
                variants={fadeUp}
                className="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-600"
              >
                {error}
              </motion.p>
            )}

            {message && (
              <motion.p
                custom={0}
                variants={fadeUp}
                className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
              >
                {message}
              </motion.p>
            )}

            <form onSubmit={handleResetSubmit} className="space-y-3">
              <motion.div custom={3} variants={fadeUp}>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-black uppercase">
                  New Password
                </label>
                <div className={inputClass}>
                  <IoLockClosedOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="cursor-pointer text-black/40 transition-colors hover:text-black"
                  >
                    {showPassword ? (
                      <IoEyeOutline size={17} />
                    ) : (
                      <IoEyeOffOutline size={17} />
                    )}
                  </button>
                </div>
              </motion.div>

              <motion.div custom={4} variants={fadeUp}>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-black uppercase">
                  Confirm Password
                </label>
                <div className={inputClass}>
                  <IoLockClosedOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                    className="cursor-pointer text-black/40 transition-colors hover:text-black"
                  >
                    {showConfirm ? (
                      <IoEyeOutline size={17} />
                    ) : (
                      <IoEyeOffOutline size={17} />
                    )}
                  </button>
                </div>
              </motion.div>

              <motion.div custom={5} variants={fadeUp} className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#0A84FF] py-3 text-[13px] font-semibold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Updating..." : "Update Password"}
                  {!loading && (
                    <FiArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  )}
                </button>
              </motion.div>

              <motion.div custom={6} variants={fadeUp} className="pt-1 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0A84FF] transition-colors hover:text-black"
                >
                  <IoChevronBackOutline size={14} /> Back to Log In
                </Link>
              </motion.div>

              <motion.div
                custom={7}
                variants={fadeUp}
                className="flex items-start gap-2.5 rounded-2xl border border-black/10 bg-white/70 px-4 py-3 text-[11px] leading-relaxed text-black/65"
              >
                <IoShieldCheckmarkOutline
                  size={16}
                  className="mt-0.5 shrink-0 text-[#0A84FF]"
                />
                <p>
                  Your details stay private. We only use them to run your job
                  search, and we protect them as carefully as we can. Read our{" "}
                  <Link
                    href="/privacy"
                    className="font-semibold text-black underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </motion.div>
            </form>
          </motion.div>

          <motion.aside
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-black/15 bg-white p-5 sm:p-6 md:max-w-none"
          >
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-black/15 bg-[#FCFCFA] px-3 py-1 text-[11px] font-bold tracking-wider text-black uppercase">
              <span className="h-2 w-2 rounded-full bg-[#0A84FF]" />
              Why JobsAbroad
            </span>

            <h2 className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.35rem,2.6vw,1.85rem)] leading-[1.1] font-normal tracking-tight text-black">
              You study.
              <br />
              <span style={{ color: BRAND_BLUE }}>We handle the job hunt.</span>
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed text-black/70">
              JobsAbroad pairs you with a real career consultant who finds and
              applies to international jobs for you, every day, until an
              interview call is in your hands.
            </p>

            <ul className="mt-4 space-y-2">
              {offers.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]">
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path
                        d="M1 4L3.5 6.5L9 1"
                        stroke="white"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="text-black/85">{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-1 items-end">
              <Image
                src={authAvatar}
                alt="People from every profession ready to work abroad"
                className="h-auto w-full object-contain mix-blend-multiply"
                priority
              />
            </div>
          </motion.aside>
        </main>
      </div>
    </div>
  );
}

export default function ResetPassword() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#FCFCFA]">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-[#0A84FF]" />
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}