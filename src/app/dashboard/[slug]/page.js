"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Briefcase } from "lucide-react";
import { IoPencilOutline, IoCloseOutline } from "react-icons/io5";
import { auth, db } from "@/lib/firebase";
import {
  DEFAULT_PROFILE,
  DEFAULT_ABOUT,
  BtnPrimary,
  BLUE,
  BLUE_BG,
} from "@/profileComponents/shared";
import ProfileStrength, { STRENGTH_ITEMS } from "@/profileComponents/ProfileStrength";
import SimpleProfileEdit from "@/profileComponents/SimpleProfileEdit";
import SimpleProfileCard from "@/profileComponents/SimpleProfileCard";
import RecommendedJobsWidget from "@/profileComponents/RecommendedJobsWidget";
import ResumeCenterCard from "@/profileComponents/ResumeCenterCard";
import DashboardFooterLinks from "@/dashboardComponents/DashboardFooterLinks";
import { computeCompletedItems } from "@/lib/Computecompleteditems";

// Strength keys that live inside another section of the card
const SECTION = { photo: "basicInfo", links: "basicInfo" };

// One overlay shared by both modals
const Overlay = ({ onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/45"
    onClick={onClose}
  >
    <div
      className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[88vh] overflow-y-auto shadow-2xl border border-[#EFEFEA]"
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  </div>
);

// Used in the login modal AND the logged-out header
function AuthButtons({ className = "" }) {
  const router = useRouter();
  return [
    ["Sign in", "/login", "text-white hover:opacity-90"],
    ["Sign up", "/signup", "border border-[#E5E5DF] text-[#333332] bg-white hover:bg-[#FCFCFA]"],
  ].map(([label, href, cls]) => (
    <button
      key={label}
      onClick={() => router.push(href)}
      className={`${className} py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-colors ${cls}`}
      style={label === "Sign in" ? { backgroundColor: BLUE } : undefined}
    >
      {label}
    </button>
  ));
}

const LoginPrompt = ({ onClose }) => (
  <Overlay onClose={onClose}>
    <div
      className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
      style={{ backgroundColor: BLUE_BG }}
    >
      <Briefcase size={22} style={{ color: BLUE }} />
    </div>
    <h2 className="text-lg font-bold text-[#141413] mb-1">Sign in to continue</h2>
    <p className="text-sm text-[#4A4A48] mb-5">
      Sign in to view contact details, message candidates, or apply to jobs.
    </p>
    <div className="flex gap-2">
      <AuthButtons className="flex-1" />
    </div>
  </Overlay>
);

function StrengthModal({ onClose, completedItems, onImprove }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Overlay onClose={onClose}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-bold text-[#141413]">Profile Strength</span>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="w-8 h-8 rounded-full border border-[#EFEFEA] bg-white hover:bg-[#FCFCFA] flex items-center justify-center cursor-pointer"
        >
          <IoCloseOutline size={18} />
        </button>
      </div>
      <ProfileStrength
        defaultOpen
        completedItems={completedItems}
        onImprove={(k) => {
          onClose();
          onImprove(k);
        }}
      />
    </Overlay>
  );
}

export default function ProfileSlugPage() {
  const router = useRouter();
  const slug = useParams()?.slug;

  const [status, setStatus] = useState("loading"); // loading | ok | notFound
  const [viewer, setViewer] = useState({ owner: false, loggedIn: false, employer: false });
  const [ids, setIds] = useState({ uid: null, profileUid: null });
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [about, setAbout] = useState(DEFAULT_ABOUT);
  const [experiences, setExperiences] = useState([]);
  const [educations, setEducations] = useState([]);
  const [projects, setProjects] = useState([]);
  const [resumeURL, setResumeURL] = useState("");
  const [editing, setEditing] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);
  const [strengthOpen, setStrengthOpen] = useState(false);

  useEffect(() => {
    if (!slug) return;

    const load = async (me) => {
      try {
        const slugSnap = await getDoc(doc(db, "slugs", slug));
        const target = slugSnap.data()?.uid;
        const [snap, viewerSnap] = await Promise.all([
          target && getDoc(doc(db, "users", target)),
          me && me !== target && getDoc(doc(db, "users", me)),
        ]);
        if (!snap?.exists()) return setStatus("notFound");

        const d = snap.data();
        const v = viewerSnap?.data?.() || {};
        setProfile({ ...DEFAULT_PROFILE, ...d });
        setAbout({ ...DEFAULT_ABOUT, ...d.about });
        setExperiences(d.experiences || []);
        setEducations(d.educations || []);
        setProjects(d.projects || []);
        setResumeURL(d.resumeURL || d.resume?.url || "");
        setIds({ profileUid: target, uid: me === target ? me : null });
        setViewer({
          owner: me === target,
          loggedIn: !!me,
          employer: v.role === "employer" || v.userType === "employer" || !!v.companyId,
        });
        setStatus("ok");
      } catch (err) {
        console.error("Error loading profile:", err);
        setStatus("notFound");
      }
    };

    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      load(user?.uid || null);
    });
    return () => unsub();
  }, [slug]);

  const { owner: isOwner, loggedIn: isLoggedIn, employer: isEmployerVisitor } = viewer;
  const { uid, profileUid } = ids;
  const isSimple = profile.profileType === "simple";
  const merge = (d) => setProfile((p) => ({ ...p, ...d }));

  const completedItems = computeCompletedItems({
    profile,
    about,
    experiences,
    educations,
    projects,
    resumeURL,
  });

  const requireAuth = () => {
    if (!isLoggedIn) setLoginPrompt(true);
    return !isLoggedIn;
  };

  // Row click passes its key; "Improve profile" passes nothing, so use the first missing item
  const goToMissing = (k) => {
    const key = typeof k === "string" ? k : STRENGTH_ITEMS.find((i) => !completedItems[i.key])?.key;
    const el = key && document.getElementById(`sec-${SECTION[key] || key}`);
    el
      ? el.scrollIntoView({ behavior: "smooth", block: "center" })
      : window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (status === "loading")
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-white">
        <div className="w-7 h-7 border-[3px] border-[#EFEFEA] border-t-[#3B82F6] rounded-full animate-spin" />
      </div>
    );

  if (status === "notFound")
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-3 bg-white text-center px-4">
        <p className="text-xl font-bold text-[#141413]">Profile not found</p>
        <p className="text-sm text-[#4A4A48]">
          This profile link doesn&apos;t exist, or the owner changed it.
        </p>
        <button
          onClick={() => router.push("/")}
          className="mt-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
          style={{ backgroundColor: BLUE }}
        >
          Go home
        </button>
      </div>
    );

  return (
    <div
      className="bg-white px-4 sm:px-6 lg:px-8 pt-4 pb-10"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      {loginPrompt && <LoginPrompt onClose={() => setLoginPrompt(false)} />}
      {isOwner && strengthOpen && (
        <StrengthModal
          onClose={() => setStrengthOpen(false)}
          completedItems={completedItems}
          onImprove={goToMissing}
        />
      )}

      <div className="max-w-[1200px] mx-auto">
        {(isSimple || !isLoggedIn) && (
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            {isSimple ? (
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#141413]">
                {isOwner ? "My Profile" : `${profile.name || ""}'s Profile`}
              </h1>
            ) : (
              <span />
            )}
            {isOwner && isSimple && !editing && (
              <BtnPrimary onClick={() => setEditing(true)}>
                <IoPencilOutline size={15} /> Edit profile
              </BtnPrimary>
            )}
            {!isLoggedIn && (
              <div className="flex gap-2">
                <AuthButtons className="px-4" />
              </div>
            )}
          </div>
        )}

        {isSimple ? (
          isOwner && editing ? (
            <SimpleProfileEdit
              editing
              profile={profile}
              simpleEmployers={profile.simpleEmployers || []}
              uid={uid}
              onUpdate={merge}
              onSave={(data, employers) => {
                merge({ ...data, simpleEmployers: employers });
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <SimpleProfileCard
              profile={profile}
              simpleEmployers={profile.simpleEmployers || []}
              uid={uid}
              onUpdate={isOwner ? merge : undefined}
              onAuthRequired={requireAuth}
            />
          )
        ) : (
          <div className={`grid grid-cols-1 gap-5 items-start ${isOwner ? "lg:grid-cols-12" : ""}`}>
            <main className={`min-w-0 ${isOwner ? "lg:col-span-8" : "w-full max-w-3xl mx-auto"}`}>
              <ResumeCenterCard
                uid={uid}
                profileUid={profileUid}
                isOwner={isOwner}
                isLoggedIn={isLoggedIn}
                isEmployerVisitor={isEmployerVisitor}
                profile={profile}
                setProfile={setProfile}
                about={about}
                setAbout={setAbout}
                experiences={experiences}
                setExperiences={setExperiences}
                educations={educations}
                setEducations={setEducations}
                projects={projects}
                setProjects={setProjects}
                onResumeChange={setResumeURL}
                onAuthRequired={requireAuth}
                completedItems={completedItems}
                onOpenProfileStrength={() => setStrengthOpen(true)}
              />
            </main>

            {/* Owner-only helpers. Visitors/recruiters never see these. */}
            {isOwner && (
              <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto">
                <ProfileStrength completedItems={completedItems} onImprove={goToMissing} />
                <RecommendedJobsWidget profile={profile} about={about} />
              </aside>
            )}
          </div>
        )}

        <div className="mt-8">
          <DashboardFooterLinks />
        </div>
      </div>
    </div>
  );
}