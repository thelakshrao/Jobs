"use client";

import React, { useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import logo3 from "@/images/mainlogo.png";
import authAvatar from "@/images/login-team.png";
import {
  IoMailOutline,
  IoLockClosedOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoMailOpenOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { FiArrowRight } from "react-icons/fi";
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  browserPopupRedirectResolver,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";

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

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "/dashboard";

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetSentTo, setResetSentTo] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;

      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        const existing = userSnap.exists() ? userSnap.data() : {};
        const createdAt =
          existing.createdAt ||
          (user.metadata?.creationTime
            ? new Date(user.metadata.creationTime).toISOString()
            : new Date().toISOString());

        await setDoc(
          userRef,
          {
            name: user.displayName || existing.name || "",
            email: user.email || existing.email || "",
            createdAt,
            lastLoginAt: new Date().toISOString(),
          },
          { merge: true },
        );
      } catch (docErr) {
        console.error("Failed to upsert user profile on login:", docErr);
      }

      router.push(redirectTarget);
    } catch (err) {
      if (
        err.code === "auth/user-not-found" ||
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password"
      ) {
        setError("Incorrect email or password.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else if (err.code === "auth/user-disabled") {
        setError("This account has been disabled.");
      } else {
        setError("Could not sign in. Please try again.");
      }
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await signInWithPopup(
        auth,
        googleProvider,
        browserPopupRedirectResolver,
      );
      const user = result.user;
      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);
      const existing = userSnap.exists() ? userSnap.data() : {};
      const createdAt =
        existing.createdAt ||
        (user.metadata?.creationTime
          ? new Date(user.metadata.creationTime).toISOString()
          : new Date().toISOString());

      await setDoc(
        userRef,
        {
          name: user.displayName || existing.name || "",
          email: user.email || existing.email || "",
          phone: user.phoneNumber || existing.phone || "",
          createdAt,
          lastLoginAt: new Date().toISOString(),
        },
        { merge: true },
      );
      router.push(redirectTarget);
    } catch (err) {
      console.error("Google sign-in error:", err);
      if (err.code === "auth/popup-closed-by-user") {
        setError("Sign-in was cancelled.");
      } else if (err.code === "auth/popup-blocked") {
        setError("Popup was blocked. Please allow popups and try again.");
      } else if (err.code === "auth/unauthorized-domain") {
        setError("This domain isn't authorized for Google sign-in.");
      } else {
        setError("Google sign-in failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setError("Please enter your email address above first.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetSentTo(email.trim());
    } catch (err) {
      if (
        err.code === "auth/user-not-found" ||
        err.code === "auth/invalid-email"
      ) {
        setError("No account found with that email address.");
      } else {
        setError("Failed to send reset email. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const signupHref =
    redirectTarget && redirectTarget !== "/dashboard"
      ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
      : "/signup";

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
              Log in
            </motion.span>

            <motion.h1
              custom={1}
              variants={fadeUp}
              className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.6rem,3.6vw,2.25rem)] leading-[1.08] font-normal tracking-tight text-black"
            >
              Welcome back.{" "}
              <span className="text-[#0A84FF]">Let&apos;s keep going.</span>
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-2.5 mb-5 text-[13px] leading-relaxed text-black/70"
            >
              Log in to see how your job search is going and to talk to your
              consultant.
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

            <form onSubmit={handleSubmit} className="space-y-3">
              <motion.div custom={3} variants={fadeUp}>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-black uppercase">
                  Email
                </label>
                <div className={inputClass}>
                  <IoMailOutline className="shrink-0 text-black/40" size={17} />
                  <input
                    type="email"
                    placeholder="Write your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                </div>
              </motion.div>

              <motion.div custom={4} variants={fadeUp}>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-[11px] font-bold tracking-wider text-black uppercase">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgot}
                    className="cursor-pointer text-xs font-semibold text-[#0A84FF] transition-colors hover:text-black"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className={inputClass}>
                  <IoLockClosedOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Write your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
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

              <motion.div custom={5} variants={fadeUp}>
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#0A84FF] py-3 text-[13px] font-semibold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Please wait..." : "Log In"}
                  {!loading && (
                    <FiArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  )}
                </button>
              </motion.div>

              <motion.div
                custom={6}
                variants={fadeUp}
                className="flex items-center gap-3"
              >
                <div className="h-px flex-1 bg-black/15" />
                <span className="text-xs whitespace-nowrap text-black/50">
                  or continue with
                </span>
                <div className="h-px flex-1 bg-black/15" />
              </motion.div>

              <motion.div custom={7} variants={fadeUp}>
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={loading}
                  className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-black/15 bg-white py-3 transition-colors hover:bg-black/5 disabled:opacity-50"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span className="text-[13px] font-semibold text-black">
                    Log in with Google
                  </span>
                </button>
              </motion.div>

              <motion.p
                custom={8}
                variants={fadeUp}
                className="text-center text-xs text-black/60"
              >
                Don&apos;t have an account?{" "}
                <Link
                  href={signupHref}
                  className="font-semibold text-[#0A84FF] transition-colors hover:text-black"
                >
                  Sign up here
                </Link>
              </motion.p>

              <motion.div
                custom={9}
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

      <AnimatePresence>
        {resetSentTo && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setResetSentTo("")}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl"
            >
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#0A84FF]/10">
                <IoMailOpenOutline size={26} className="text-[#0A84FF]" />
              </div>
              <h3 className="mb-2 font-[family-name:var(--font-serif)] text-2xl font-normal text-black">
                Check your inbox
              </h3>
              <p className="mb-1 text-sm leading-relaxed text-black/65">
                We&apos;ve sent a password reset link to
              </p>
              <p className="mb-4 text-sm font-semibold break-all text-[#0A84FF]">
                {resetSentTo}
              </p>
              <p className="mb-6 text-xs text-black/50">
                Can&apos;t find it? Check your spam folder.
              </p>
              <button
                type="button"
                onClick={() => setResetSentTo("")}
                className="w-full cursor-pointer rounded-full bg-[#0A84FF] py-3.5 text-sm font-semibold text-white transition-colors hover:bg-black"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#FCFCFA]">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-[#0A84FF]" />
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}