"use client";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IoMailOutline, IoLockClosedOutline, IoMailOpenOutline } from "react-icons/io5";
import { signInWithEmailAndPassword, signInWithPopup, browserPopupRedirectResolver, sendPasswordResetEmail } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { saveUser } from "@/lib/saveUser";
import AuthShell, { AuthSpinner, Field, Google, Item, PrivacyNote, SubmitButton } from "@/components/auth/AuthShell";

const wrong = "Incorrect email or password.";
const loginErrors = {
  "auth/user-not-found": wrong,
  "auth/invalid-credential": wrong,
  "auth/wrong-password": wrong,
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Please try again later.",
  "auth/user-disabled": "This account has been disabled.",
};
const googleErrors = {
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "Popup was blocked. Please allow popups and try again.",
  "auth/unauthorized-domain": "This domain isn't authorized for Google sign-in.",
};

function LoginInner() {
  const router = useRouter();
  const target = useSearchParams().get("redirect") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const start = () => {
    setError("");
    setLoading(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    start();
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      await saveUser(user, { login: true }).catch((err) => console.error("Failed to upsert user profile on login:", err));
      router.push(target);
    } catch (err) {
      setError(loginErrors[err.code] || "Could not sign in. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    start();
    try {
      const { user } = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      await saveUser(user, { phone: true, login: true });
      router.push(target);
    } catch (err) {
      console.error("Google sign-in error:", err);
      setError(googleErrors[err.code] || "Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    const address = email.trim();
    if (!address) return setError("Please enter your email address above first.");
    start();
    try {
      await sendPasswordResetEmail(auth, address);
      setSentTo(address);
    } catch (err) {
      setError(["auth/user-not-found", "auth/invalid-email"].includes(err.code) ? "No account found with that email address." : "Failed to send reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthShell badge="Log in" title="Welcome back." accent="Let's keep going." intro="Log in to see how your job search is going and to talk to your consultant." error={error} onSubmit={handleSubmit}>
        <Item i={3}>
          <Field label="Email" icon={IoMailOutline} type="email" placeholder="Write your email address" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Item>
        <Item i={4}>
          <Field
            label="Password"
            icon={IoLockClosedOutline}
            type="password"
            placeholder="Write your password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            action={<button type="button" onClick={handleForgot} className="cursor-pointer text-xs font-semibold text-[#0A84FF] transition-colors hover:text-black">Forgot password?</button>}
          />
        </Item>
        <Item i={5}><SubmitButton loading={loading}>Log In</SubmitButton></Item>
        <Google i={6} onClick={handleGoogle} disabled={loading}>Log in with Google</Google>
        <Item i={8} className="text-center text-xs text-black/60">
          Don&apos;t have an account?{" "}
          <Link href={target === "/dashboard" ? "/signup" : `/signup?redirect=${encodeURIComponent(target)}`} className="font-semibold text-[#0A84FF] transition-colors hover:text-black">Sign up here</Link>
        </Item>
        <PrivacyNote i={9} />
      </AuthShell>

      <AnimatePresence>
        {sentTo && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSentTo("")}>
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
              <h3 className="mb-2 font-[family-name:var(--font-serif)] text-2xl font-normal text-black">Check your inbox</h3>
              <p className="mb-1 text-sm leading-relaxed text-black/65">We&apos;ve sent a password reset link to</p>
              <p className="mb-4 text-sm font-semibold break-all text-[#0A84FF]">{sentTo}</p>
              <p className="mb-6 text-xs text-black/50">Can&apos;t find it? Check your spam folder.</p>
              <button type="button" onClick={() => setSentTo("")} className="w-full cursor-pointer rounded-full bg-[#0A84FF] py-3.5 text-sm font-semibold text-white transition-colors hover:bg-black">Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function Login() {
  return (
    <Suspense fallback={<AuthSpinner />}>
      <LoginInner />
    </Suspense>
  );
}