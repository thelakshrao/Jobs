"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { getEmployerDestination } from "@/lib/employerRouting";
import EmployerAuthModal from "@/employerComponets/EmployerAuthModal";
import HelpPanel from "@/employerComponets/HelpPanel";
import { motion, AnimatePresence } from "framer-motion";
import Logo from "@/images/logo.png";
import { User } from "lucide-react";

function MenuIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export default function EmpNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const pendingRedirectRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const openAuthModal = (redirect = null) => {
    pendingRedirectRef.current = redirect;
    setAuthModalOpen(true);
  };

  const handleAuthed = async (user) => {
    setAuthModalOpen(false);
    const dest = await getEmployerDestination(user.uid, {
      redirect: pendingRedirectRef.current,
    });
    pendingRedirectRef.current = null;
    router.push(dest);
  };

  const handleProfileClick = async () => {
    const user = auth.currentUser;
    if (!user) {
      openAuthModal();
      return;
    }
    const dest = await getEmployerDestination(user.uid);
    router.push(dest);
  };

  const handleDashboardClick = async () => {
    const user = auth.currentUser;
    if (!user) {
      openAuthModal();
      return;
    }
    const dest = await getEmployerDestination(user.uid);
    router.push(dest);
  };

  const handlePostJobClick = async () => {
    const user = auth.currentUser;
    if (!user) {
      openAuthModal("create-job");
      return;
    }
    const dest = await getEmployerDestination(user.uid, {
      redirect: "create-job",
    });
    router.push(dest);
  };

  const handleRequireAuth = () => {
    setHelpOpen(false);
    openAuthModal();
  };

  const navLinkClass =
    "text-[15px] font-normal tracking-[0.01em] text-[#1A1A1A] hover:text-[#3B82F6] transition-colors duration-200";

  return (
    <>
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-14 h-20 transition-all duration-300 ${scrolled
            ? "bg-[#F5F5EF]/90 backdrop-blur-md shadow-[0_2px_16px_rgba(0,0,0,0.05)]"
            : "bg-transparent"
          }`}
      >
        <a href="/employer" className="flex items-center">
          <img
            src={Logo.src}
            alt="Jobs Abroad Logo"
            className="h-9 md:h-11 w-auto block transition-all duration-300"
          />
        </a>

        <nav className="hidden md:flex items-center gap-12 lg:gap-16">
          <a href="/employer" className={`no-underline ${navLinkClass}`}>
            Home
          </a>

          <button
            onClick={handlePostJobClick}
            className={`bg-transparent border-none cursor-pointer p-0 ${navLinkClass}`}
          >
            Post a Job
          </button>

          <button
            onClick={handleDashboardClick}
            className={`bg-transparent border-none cursor-pointer p-0 ${navLinkClass}`}
          >
            Dashboard
          </button>

          <button
            onClick={() => setHelpOpen(true)}
            className={`bg-transparent border-none cursor-pointer p-0 ${navLinkClass}`}
          >
            Help?
          </button>
        </nav>

        <motion.button
          whileTap={{ scale: 0.92 }}
          className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-black/10 cursor-pointer transition-colors ${scrolled
              ? "bg-white/80 text-[#1A1A1A]"
              : "bg-[#F5F5EF]/80 text-[#1A1A1A]"
            }`}
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Menu"
        >
          {mobileOpen ? <CloseIcon /> : <MenuIcon />}
        </motion.button>
      </motion.header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden fixed top-0 left-0 bottom-0 z-50 w-[65vw] max-w-xs flex flex-col bg-[#F5F5EF] shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 h-16 border-b border-black/[0.07] shrink-0">
              <a href="/employer" className="flex items-center">
                <img src={Logo.src} alt="Logo" className="h-8 w-auto block" />
              </a>
              <button
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#1A1A1A] hover:text-[#3B82F6] hover:bg-black/5 bg-transparent border-none cursor-pointer transition-colors"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <CloseIcon />
              </button>
            </div>

            <nav className="flex flex-col px-4 py-6 flex-1 overflow-y-auto gap-2">
              <a
                href="/employer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center px-3 py-3 rounded-xl text-[15px] font-normal text-[#1A1A1A] hover:text-[#3B82F6] hover:bg-black/5 no-underline transition-colors"
              >
                Home
              </a>

              <button
                onClick={() => {
                  setMobileOpen(false);
                  handlePostJobClick();
                }}
                className="flex items-center px-3 py-3 rounded-xl text-[15px] font-normal text-[#1A1A1A] hover:text-[#3B82F6] hover:bg-black/5 transition-colors bg-transparent border-none cursor-pointer text-left w-full"
              >
                Post a Job
              </button>

              <button
                onClick={() => {
                  setMobileOpen(false);
                  handleDashboardClick();
                }}
                className="flex items-center px-3 py-3 rounded-xl text-[15px] font-normal text-[#1A1A1A] hover:text-[#3B82F6] hover:bg-black/5 transition-colors bg-transparent border-none cursor-pointer text-left w-full"
              >
                Dashboard
              </button>

              <button
                onClick={() => {
                  setMobileOpen(false);
                  setHelpOpen(true);
                }}
                className="flex items-center px-3 py-3 rounded-xl text-[15px] font-normal text-[#1A1A1A] hover:text-[#3B82F6] hover:bg-black/5 transition-colors bg-transparent border-none cursor-pointer w-full text-left"
              >
                Help?
              </button>
            </nav>

            <div className="px-4 pb-8 pt-4 border-t border-black/[0.07] shrink-0 flex flex-col gap-3">
              <div className="flex items-center gap-3 mb-1">
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    handleProfileClick();
                  }}
                  className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1A1A1A] text-white cursor-pointer hover:bg-[#3B82F6] transition-colors border-none"
                >
                  <User size={16} strokeWidth={2.5} />
                </button>
                <span className="text-[14px] font-normal text-[#1A1A1A]">
                  My Account
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <EmployerAuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          pendingRedirectRef.current = null;
        }}
        onAuthed={handleAuthed}
      />

      <HelpPanel
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        role="employer"
        onRequireAuth={handleRequireAuth}
      />
    </>
  );
}