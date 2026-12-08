"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import logo3 from "@/images/mainlogo.png";
import authAvatar from "@/images/login-team.png";
import {
  IoPersonOutline,
  IoMailOutline,
  IoLockClosedOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoCallOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { FiArrowRight } from "react-icons/fi";
import {
  createUserWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";

const BRAND_BLUE = "#0A84FF";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.52, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] },
  }),
};

const steps = [
  {
    title: "Create your free account",
    text: "It takes about a minute. Just your name, email and a password.",
  },
  {
    title: "Go Premium when you're ready",
    text: "A real career consultant is assigned to your case and gets to know you.",
  },
  {
    title: "You study, we apply",
    text: "We search and apply for jobs every day until you have an interview call.",
  },
];

const inputClass =
  "flex items-center gap-3 rounded-full border border-black/15 bg-white px-4 py-2.5 transition-colors focus-within:border-[#0A84FF]";

const labelClass =
  "mb-1.5 block text-[11px] font-bold tracking-wider text-black uppercase";

const hintClass = "mt-1 pl-5 text-[11px] text-black/50";

const Signup = () => {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);

    let userCredential;
    try {
      userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("This email is already registered. Try logging in.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/weak-password") {
        setError("Password must be at least 6 characters.");
      } else {
        setError("Could not create account. Please try again.");
      }
      setLoading(false);
      return;
    }

    try {
      await updateProfile(userCredential.user, { displayName: fullName });
      await setDoc(doc(db, "users", userCredential.user.uid), {
        name: fullName,
        email: email,
        phone: phone,
        createdAt: new Date().toISOString(),
      });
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
      const result = await signInWithPopup(auth, googleProvider);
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
        },
        { merge: true },
      );
      router.push("/dashboard");
    } catch (err) {
      setError("Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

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
              Create account
            </motion.span>

            <motion.h1
              custom={1}
              variants={fadeUp}
              className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.6rem,3.6vw,2.25rem)] leading-[1.08] font-normal tracking-tight text-black"
            >
              Your global career{" "}
              <span className="text-[#0A84FF]">starts here.</span>
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-2.5 mb-5 text-[13px] leading-relaxed text-black/70"
            >
              Fill in the details below to join JobsAbroad. It&apos;s free to
              sign up and takes about a minute.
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
                <label className={labelClass}>Full Name</label>
                <div className={inputClass}>
                  <IoPersonOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type="text"
                    placeholder="Write your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                </div>
              </motion.div>

              <motion.div custom={4} variants={fadeUp}>
                <label className={labelClass}>Email</label>
                <div className={inputClass}>
                  <IoMailOutline className="shrink-0 text-black/40" size={17} />
                  <input
                    type="email"
                    placeholder="Write your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                </div>
                <p className={hintClass}>
                  We&apos;ll send updates about your job search here.
                </p>
              </motion.div>

              <motion.div custom={5} variants={fadeUp}>
                <label className={labelClass}>
                  Phone Number{" "}
                  <span className="font-medium text-black/45 normal-case">
                    (optional)
                  </span>
                </label>
                <div className={inputClass}>
                  <IoCallOutline className="shrink-0 text-black/40" size={17} />
                  <input
                    type="tel"
                    placeholder="Write your phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 bg-transparent text-[13px] text-black outline-none placeholder:text-black/40"
                  />
                </div>
                <p className={hintClass}>
                  Your consultant may call you to understand your goals.
                </p>
              </motion.div>

              <motion.div custom={6} variants={fadeUp}>
                <label className={labelClass}>Password</label>
                <div className={inputClass}>
                  <IoLockClosedOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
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
                <p className={hintClass}>Use at least 6 characters.</p>
              </motion.div>

              <motion.div custom={7} variants={fadeUp}>
                <label className={labelClass}>Confirm Password</label>
                <div className={inputClass}>
                  <IoLockClosedOutline
                    className="shrink-0 text-black/40"
                    size={17}
                  />
                  <input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Write the same password again"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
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

              <motion.div
                custom={8}
                variants={fadeUp}
                className="rounded-2xl border border-black/10 bg-white/70 px-4 py-3"
              >
                <div className="flex items-start gap-2.5 text-[11px] leading-relaxed text-black/65">
                  <IoShieldCheckmarkOutline
                    size={16}
                    className="mt-0.5 shrink-0 text-[#0A84FF]"
                  />
                  <p>
                    We collect your name, email and phone number only to run
                    your job search and contact you. We keep your details
                    secure and protect them as carefully as we can. We never
                    sell your data.
                  </p>
                </div>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-black/80">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    required
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#0A84FF]"
                  />
                  <span>
                    I have read and agree to the{" "}
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="font-semibold text-[#0A84FF] underline"
                    >
                      Privacy Policy
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="font-semibold text-[#0A84FF] underline"
                    >
                      Terms of Service
                    </Link>
                    .
                  </span>
                </label>
              </motion.div>

              <motion.div custom={9} variants={fadeUp}>
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#0A84FF] py-3 text-[13px] font-semibold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Please wait..." : "Create Account"}
                  {!loading && (
                    <FiArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  )}
                </button>
              </motion.div>

              <motion.div
                custom={10}
                variants={fadeUp}
                className="flex items-center gap-3"
              >
                <div className="h-px flex-1 bg-black/15" />
                <span className="text-xs whitespace-nowrap text-black/50">
                  or continue with
                </span>
                <div className="h-px flex-1 bg-black/15" />
              </motion.div>

              <motion.div custom={11} variants={fadeUp}>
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
                    Sign up with Google
                  </span>
                </button>
              </motion.div>

              <motion.p
                custom={12}
                variants={fadeUp}
                className="text-center text-xs text-black/60"
              >
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#0A84FF] transition-colors hover:text-black"
                >
                  Login here
                </Link>
              </motion.p>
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
              How it works
            </span>

            <h2 className="mt-3 font-[family-name:var(--font-serif)] text-[clamp(1.35rem,2.6vw,1.85rem)] leading-[1.1] font-normal tracking-tight text-black">
              Stop struggling.
              <br />
              <span style={{ color: BRAND_BLUE }}>Start working.</span>
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed text-black/70">
              Every skill has a place abroad. JobsAbroad gives you a personal
              consultant and a clear path from sign-up to interview.
            </p>

            <ol className="mt-4 space-y-2.5">
              {steps.map((step, i) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-black">
                      {step.title}
                    </p>
                    <p className="text-xs leading-relaxed text-black/65">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-4 rounded-xl bg-[#FCFCFA] px-4 py-2.5 text-xs font-medium text-black/80">
              100% money-back guarantee: if we don&apos;t deliver, you get a
              full refund.
            </p>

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
};

export default Signup;