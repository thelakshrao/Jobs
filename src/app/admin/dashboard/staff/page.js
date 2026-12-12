"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { auth, db, firebaseConfig } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as secondarySignOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
} from "firebase/firestore";
import AdminSidebar, {
  getStoredSidebarCollapsed,
  TOGGLE_EVENT,
} from "@/adminComponents/AdminSidebar";
import {
  Plus,
  X,
  Copy,
  Check,
  Pencil,
  Trash2,
  Mail,
  Phone,
  ShieldCheck,
  Search,
  Sparkles,
  Hash,
  Users,
  KeyRound,
  Tag,
} from "lucide-react";
import {
  TOP_TIER,
  MID_TIER,
  UNIQUE_ROLES,
  PRESET_ROLES,
  SUGGESTED_CUSTOM_ROLES,
  canManage,
  canAdd,
  assignableRoles,
  generatePasscode,
  generateEmployeeId,
} from "@/lib/adminRoles";

const BRAND_BLUE = "#3B82F6";

const ROLE_STYLE = {
  Founder: "bg-[#000000] text-[#FCFCFA] border-[#000000]",
  "Co-Founder": "bg-[#000000]/85 text-[#FCFCFA] border-[#000000]/85",
  Developer: "bg-[#3B82F6]/12 text-[#3B82F6] border-[#3B82F6]/30",
  "Managing Head": "bg-amber-50 text-amber-800 border-amber-200",
  "Technical Head": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Marketing Head": "bg-purple-50 text-purple-800 border-purple-200",
  "Social Media Head": "bg-sky-50 text-sky-800 border-sky-200",
  Staff: "bg-black/5 text-black/70 border-black/12",
};

function getRoleClass(role) {
  return (
    ROLE_STYLE[role] || "bg-[#3B82F6]/8 text-[#000000] border-[#3B82F6]/25"
  );
}

function getInitials(name) {
  const parts = (name || "JA").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function normalizeRoleLabel(raw) {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function RoleBadges({ roles = [] }) {
  const list = Array.isArray(roles) && roles.length ? roles : ["Staff"];
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((r) => (
        <span
          key={r}
          className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${getRoleClass(
            r,
          )}`}
        >
          {r}
        </span>
      ))}
    </div>
  );
}

function RoleSelector({
  selectedRoles,
  setSelectedRoles,
  presetOptions,
  allExistingRoles,
  takenUniqueRoles,
  ownRoles = [],
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [focused, setFocused] = useState(false);

  // Build suggestion pool from existing staff roles + built-in custom role suggestions
  const suggestionPool = useMemo(() => {
    const merged = new Set([
      ...allExistingRoles,
      ...SUGGESTED_CUSTOM_ROLES,
    ]);
    // Exclude unique roles already held by someone else
    return Array.from(merged).filter(
      (r) =>
        r &&
        r !== "Staff" &&
        (!UNIQUE_ROLES.includes(r) ||
          !takenUniqueRoles.includes(r) ||
          ownRoles.includes(r)),
    );
  }, [allExistingRoles, takenUniqueRoles, ownRoles]);

  const filteredSuggestions = useMemo(() => {
    const q = customInput.trim().toLowerCase();
    return suggestionPool
      .filter((r) => !selectedRoles.includes(r))
      .filter((r) => !q || r.toLowerCase().includes(q))
      .slice(0, 6);
  }, [suggestionPool, selectedRoles, customInput]);

  const togglePreset = (r) => {
    setSelectedRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const addCustomRole = (rawValue) => {
    const formatted = normalizeRoleLabel(rawValue || customInput);
    if (!formatted) return;

    // Prevent assigning a unique role already held by someone else
    if (
      UNIQUE_ROLES.includes(formatted) &&
      takenUniqueRoles.includes(formatted) &&
      !ownRoles.includes(formatted)
    ) {
      return;
    }

    setSelectedRoles((prev) =>
      prev.includes(formatted) ? prev : [...prev, formatted],
    );
    setCustomInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (customInput.trim()) {
        addCustomRole(customInput);
      }
    }
  };

  // Custom roles currently selected that aren't in presetOptions
  const extraSelectedRoles = selectedRoles.filter(
    (r) => !presetOptions.includes(r),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {presetOptions.slice(0, 5).map((r) => {
          const active = selectedRoles.includes(r);
          return (
            <button
              type="button"
              key={r}
              onClick={() => togglePreset(r)}
              className={`text-xs font-extrabold px-3 py-1.5 rounded-full border transition cursor-pointer ${active
                ? getRoleClass(r)
                : "bg-white text-black/60 border-black/12 hover:border-[#000000]"
                }`}
            >
              {r}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setOtherOpen((v) => !v)}
          className={`inline-flex items-center gap-1 text-xs font-extrabold px-3 py-1.5 rounded-full border transition cursor-pointer ${otherOpen || extraSelectedRoles.length > 0
            ? "bg-[#3B82F6]/12 text-[#3B82F6] border-[#3B82F6]/35"
            : "bg-[#FCFCFA] text-black/65 border-dashed border-black/25 hover:border-[#000000]"
            }`}
        >
          <Plus size={12} />
          Other
        </button>
      </div>
      {extraSelectedRoles.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {extraSelectedRoles.map((r) => (
            <span
              key={r}
              className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1 rounded-full border ${getRoleClass(
                r,
              )}`}
            >
              {r}
              <button
                type="button"
                onClick={() => togglePreset(r)}
                className="hover:opacity-70 cursor-pointer"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      {(otherOpen || extraSelectedRoles.length > 0) && (
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40"
              />
              <input
                type="text"
                value={customInput}
                onFocus={() => setFocused(true)}
                onBlur={() => setTimeout(() => setFocused(false), 150)}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type role (e.g. HR Executive, Social Media Marketing)..."
                className="w-full pl-8 pr-3 py-2 text-xs font-bold bg-[#FCFCFA] border border-black/15 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
              />
            </div>
            <button
              type="button"
              onClick={() => addCustomRole(customInput)}
              disabled={!customInput.trim()}
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#000000] text-[#FCFCFA] disabled:opacity-35 cursor-pointer shrink-0"
            >
              Add
            </button>
          </div>
          {focused &&
            (filteredSuggestions.length > 0 || customInput.trim().length > 0) && (
              <div className="mt-1.5 rounded-2xl border border-black/12 bg-white shadow-lg overflow-hidden divide-y divide-black/6">
                {filteredSuggestions.map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    onMouseDown={() => addCustomRole(sug)}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#000000] hover:bg-[#FCFCFA] flex items-center justify-between cursor-pointer"
                  >
                    <span>{sug}</span>
                    <span className="text-[10px] font-extrabold text-[#3B82F6]">
                      Select
                    </span>
                  </button>
                ))}

                {customInput.trim() &&
                  !suggestionPool.some(
                    (s) =>
                      s.toLowerCase() === customInput.trim().toLowerCase(),
                  ) && (
                    <button
                      type="button"
                      onMouseDown={() => addCustomRole(customInput)}
                      className="w-full px-3.5 py-2 text-left text-xs font-extrabold text-[#3B82F6] bg-[#3B82F6]/5 hover:bg-[#3B82F6]/10 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={12} />
                      Create &ldquo;{normalizeRoleLabel(customInput)}&rdquo;
                    </button>
                  )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}

function AddStaffModal({
  onClose,
  onCreated,
  currentRoles,
  takenUniqueRoles,
  allExistingRoles,
  existingIds,
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roles, setRoles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [existingMatch, setExistingMatch] = useState(null);
  const [copied, setCopied] = useState("");

  const available = assignableRoles(currentRoles, takenUniqueRoles);

  const findExisting = async (targetEmail) => {
    const adminSnap = await getDocs(
      query(collection(db, "admin_staff"), where("email", "==", targetEmail)),
    );
    if (!adminSnap.empty) return { blocked: true };

    const usersSnap = await getDocs(
      query(collection(db, "users"), where("email", "==", targetEmail)),
    );
    if (!usersSnap.empty) {
      const d = usersSnap.docs[0];
      return {
        uid: d.id,
        source: "users",
        label: "an existing applicant account",
      };
    }

    const employersSnap = await getDocs(
      query(collection(db, "employers"), where("email", "==", targetEmail)),
    );
    if (!employersSnap.empty) {
      const d = employersSnap.docs[0];
      return {
        uid: d.id,
        source: "employers",
        label: "an existing employer account",
      };
    }

    return null;
  };

  const handleContinue = async (e) => {
    e.preventDefault();
    setError("");
    setExistingMatch(null);
    if (!name.trim() || !email.trim()) {
      setError("Name and email are required.");
      return;
    }
    if (roles.length === 0) {
      setError("Please select or create at least one role.");
      return;
    }
    setChecking(true);
    try {
      const match = await findExisting(email.trim());
      if (match?.blocked) {
        setError("This person is already an admin staff member.");
        setChecking(false);
        return;
      }
      if (match) {
        setExistingMatch(match);
        setChecking(false);
        return;
      }
      await createFreshAccount();
    } catch (err) {
      console.error(err);
      setError("Something went wrong checking this email. Please try again.");
      setChecking(false);
    }
  };

  const createFreshAccount = async () => {
    setSubmitting(true);
    let secondaryApp;
    try {
      const passcode = generatePasscode();
      const employeeId = generateEmployeeId(existingIds);

      secondaryApp = initializeApp(firebaseConfig, "StaffCreate-" + Date.now());
      const secondaryAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        email.trim(),
        passcode,
      );
      const uid = cred.user.uid;
      await secondarySignOut(secondaryAuth);

      await setDoc(doc(db, "admin_staff", uid), {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        employee_id: employeeId,
        roles,
        status: "active",
        mustResetPassword: true,
        addedBy: auth.currentUser?.uid || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      setResult({ passcode, employeeId, email: email.trim(), existing: false });
      onCreated();
    } catch (err) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError(
          "This email already has a login account, but we couldn't find their profile automatically. Please check the email and try again.",
        );
      } else {
        setError("Could not create account. Please try again.");
      }
    } finally {
      if (secondaryApp) {
        try {
          await deleteApp(secondaryApp);
        } catch { }
      }
      setSubmitting(false);
      setChecking(false);
    }
  };

  const handleAddExisting = async () => {
    if (roles.length === 0) {
      setError("Please select or create at least one role.");
      return;
    }
    setSubmitting(true);
    try {
      const employeeId = generateEmployeeId(existingIds);
      await setDoc(doc(db, "admin_staff", existingMatch.uid), {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        employee_id: employeeId,
        roles,
        status: "active",
        mustResetPassword: false,
        addedBy: auth.currentUser?.uid || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setResult({ employeeId, email: email.trim(), existing: true });
      onCreated();
    } catch (err) {
      console.error(err);
      setError("Could not add this staff member. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4">
      <div className="bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-black/10 bg-[#FCFCFA] flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#000000]">
            {result ? "Staff Access Granted" : "Add Staff Member"}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-black/50 hover:bg-black/5 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-4">
            {result.existing ? (
              <p className="text-xs text-black/65 font-medium leading-relaxed">
                <span className="font-extrabold text-[#000000]">
                  {result.email}
                </span>{" "}
                already has an account — they can log in to the admin panel
                using their existing password. Their new Employee ID is{" "}
                <span className="font-mono font-extrabold text-[#000000]">
                  {result.employeeId}
                </span>
                .
              </p>
            ) : (
              <>
                <p className="text-xs text-black/65 font-medium leading-relaxed">
                  Share these credentials securely with{" "}
                  <span className="font-extrabold text-[#000000]">
                    {result.email}
                  </span>
                  . They&apos;ll be asked to set a new password the first time
                  they log in.
                </p>
                {[
                  { label: "Employee ID", value: result.employeeId, key: "id" },
                  {
                    label: "Default Passcode",
                    value: result.passcode,
                    key: "pass",
                  },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1 block">
                      {f.label}
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 px-3.5 py-2.5 bg-[#FCFCFA] border border-black/12 rounded-xl font-mono text-sm font-extrabold text-[#000000]">
                        {f.value}
                      </div>
                      <button
                        onClick={() => copy(f.value, f.key)}
                        className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#000000] text-[#FCFCFA] shrink-0 cursor-pointer"
                      >
                        {copied === f.key ? (
                          <Check size={15} />
                        ) : (
                          <Copy size={15} />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold bg-[#000000] text-[#FCFCFA] mt-2 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleContinue} className="p-6 space-y-4">
            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600">
                {error}
              </div>
            )}

            {existingMatch && (
              <div className="px-3.5 py-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs font-extrabold text-amber-800 mb-1">
                  Email already in use
                </p>
                <p className="text-xs font-medium text-amber-700 mb-3">
                  <span className="font-bold">{email}</span> belongs to{" "}
                  {existingMatch.label}. You can grant this person admin access
                  directly — they&apos;ll keep logging in with their current
                  password.
                </p>
                <button
                  type="button"
                  onClick={handleAddExisting}
                  disabled={submitting}
                  className="w-full py-2 rounded-xl text-xs font-extrabold bg-[#000000] text-[#FCFCFA] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? "Adding…" : "Add Them Directly"}
                </button>
              </div>
            )}

            <div>
              <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
                Full Name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!!existingMatch}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setExistingMatch(null);
                }}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
              />
            </div>
            <div>
              <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
                Phone Number
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!!existingMatch}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
                Role (Select or Create)
              </label>
              <RoleSelector
                selectedRoles={roles}
                setSelectedRoles={setRoles}
                presetOptions={available}
                allExistingRoles={allExistingRoles}
                takenUniqueRoles={takenUniqueRoles}
              />
            </div>

            {!existingMatch && (
              <button
                type="submit"
                disabled={checking || submitting}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold bg-[#000000] text-[#FCFCFA] hover:bg-black/85 disabled:opacity-60 cursor-pointer"
              >
                {checking
                  ? "Checking…"
                  : submitting
                    ? "Creating…"
                    : "Create Account"}
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

function EditStaffModal({
  staff,
  currentRoles,
  takenUniqueRoles,
  allExistingRoles,
  onClose,
  onSaved,
  onDeleted,
  canDelete,
  isSelf,
}) {
  const [name, setName] = useState(staff.name || "");
  const [phone, setPhone] = useState(staff.phone || "");
  const [roles, setRoles] = useState(staff.roles || []);
  const [status, setStatus] = useState(staff.status || "active");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const ownRoles = staff.roles || [];
  const availablePresets = PRESET_ROLES.filter(
    (r) =>
      !UNIQUE_ROLES.includes(r) ||
      !takenUniqueRoles.includes(r) ||
      ownRoles.includes(r),
  );

  const isMidActor = !currentRoles.some((r) => TOP_TIER.includes(r));

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, "admin_staff", staff.id), {
        name: name.trim(),
        phone: phone.trim(),
        roles: isMidActor ? staff.roles : roles.length ? roles : ["Staff"],
        status: isSelf ? "active" : status,
        updatedAt: new Date().toISOString(),
      });
      onSaved();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await deleteDoc(doc(db, "admin_staff", staff.id));
      onDeleted();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4">
      <div className="bg-white rounded-3xl border border-black/15 shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-black/10 bg-[#FCFCFA] flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#000000]">
            {isSelf ? "Edit My Profile" : "Edit Staff Member"}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-black/50 hover:bg-black/5 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
              Full Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
            />
          </div>
          <div>
            <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
              Phone Number
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
            />
          </div>
          {!isSelf && (
            <div>
              <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#FCFCFA] border border-black/12 rounded-xl outline-none cursor-pointer"
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          )}
          <div>
            <label className="text-[10.5px] font-extrabold text-black/45 uppercase tracking-wider mb-1.5 block">
              Role (Attach Multiple or Create New)
            </label>
            {isMidActor ? (
              <RoleBadges roles={staff.roles} />
            ) : (
              <RoleSelector
                selectedRoles={roles}
                setSelectedRoles={setRoles}
                presetOptions={availablePresets}
                allExistingRoles={allExistingRoles}
                takenUniqueRoles={takenUniqueRoles}
                ownRoles={ownRoles}
              />
            )}
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-[#000000] text-[#FCFCFA] hover:bg-black/85 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
            {canDelete && (
              <button
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>

          {confirmDelete && (
            <div className="mt-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200">
              <p className="text-xs font-extrabold text-rose-700 mb-2">
                Remove {staff.name} permanently? This cannot be undone.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleDelete}
                  className="flex-1 py-2 rounded-xl text-xs font-extrabold text-white bg-rose-600 cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2 rounded-xl text-xs font-extrabold text-black/70 bg-white border border-black/12 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function StaffPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [me, setMe] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState(null);

  useEffect(() => {
    setCollapsed(getStoredSidebarCollapsed());
    const handler = () => setCollapsed(getStoredSidebarCollapsed());
    window.addEventListener(TOGGLE_EVENT, handler);
    return () => window.removeEventListener(TOGGLE_EVENT, handler);
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        router.replace("/admin");
        return;
      }
      try {
        const snap = await getDoc(doc(db, "admin_staff", user.uid));
        if (!snap.exists() || snap.data().status !== "active") {
          await signOut(auth);
          router.replace("/admin");
          return;
        }
        setMe({ id: user.uid, ...snap.data() });
        setChecking(false);
      } catch (err) {
        console.error(err);
        router.replace("/admin");
      }
    });
    return () => unsubscribe();
  }, [router]);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, "admin_staff"), orderBy("createdAt", "desc")),
      );
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setStaff(list);
      if (auth.currentUser) {
        const freshMe = list.find((item) => item.id === auth.currentUser.uid);
        if (freshMe) setMe(freshMe);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (checking) return;
    loadStaff();
  }, [checking]);

  const takenUniqueRoles = useMemo(
    () =>
      staff.flatMap((s) =>
        (s.roles || []).filter((r) => UNIQUE_ROLES.includes(r)),
      ),
    [staff],
  );

  // Every unique role currently held by any team member (drives dynamic filter tabs & autocomplete)
  const activeRoleFilters = useMemo(() => {
    const set = new Set();
    staff.forEach((s) => {
      (s.roles || []).forEach((r) => {
        if (r) set.add(r);
      });
    });
    return ["All", ...Array.from(set)];
  }, [staff]);

  const allExistingRoles = useMemo(
    () => activeRoleFilters.filter((r) => r !== "All"),
    [activeRoleFilters],
  );

  const existingIds = useMemo(() => staff.map((s) => s.employee_id), [staff]);

  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      const matchesSearch =
        !search.trim() ||
        (s.name || "").toLowerCase().includes(search.trim().toLowerCase()) ||
        (s.email || "").toLowerCase().includes(search.trim().toLowerCase()) ||
        (s.employee_id || "")
          .toLowerCase()
          .includes(search.trim().toLowerCase()) ||
        (s.roles || []).some((r) =>
          r.toLowerCase().includes(search.trim().toLowerCase()),
        );
      const matchesRole =
        roleFilter === "All" || (s.roles || []).includes(roleFilter);
      return matchesSearch && matchesRole;
    });
  }, [staff, search, roleFilter]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA]">
        <div className="w-6 h-6 border-2 border-[#000000] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const myRoles = me?.roles || [];
  const activeCount = staff.filter((s) => s.status === "active").length;

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#000000]">
      <AdminSidebar />
      <main
        className={`pt-14 md:pt-0 transition-all duration-200 ${collapsed ? "md:ml-20" : "md:ml-60"
          }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-[#000000] tracking-tight">
                      Team Members
                    </h1>
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: "#3B82F61A", color: BRAND_BLUE }}
                    >
                      <Users size={11} />
                      {staff.length} Staff
                    </span>
                  </div>
                  <div className="w-10 h-1 rounded-full bg-[#000000] mt-2" />
                </div>

                <div className="relative w-full sm:w-72">
                  <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, role, ID, or email..."
                    className="w-full bg-white border border-black/12 rounded-xl pl-9 pr-3.5 py-2.5 text-xs font-semibold text-[#000000] placeholder:text-black/40 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-black/12 p-3">
                <div className="flex flex-wrap gap-1.5">
                  {activeRoleFilters.map((role) => {
                    const active = roleFilter === role;
                    return (
                      <button
                        key={role}
                        onClick={() => setRoleFilter(role)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${active
                          ? "bg-[#000000] text-[#FCFCFA]"
                          : "bg-[#FCFCFA] text-black/60 hover:text-[#000000]"
                          }`}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>

                <div className="text-xs font-bold text-black/50 px-2 tabular-nums">
                  {activeCount} active · {staff.length - activeCount} suspended
                </div>
              </div>
              {loading ? (
                <div className="bg-white rounded-2xl border border-black/12 p-12 text-center text-xs font-bold text-black/45">
                  Loading team members…
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
                  {filteredStaff.map((s) => {
                    const isMe = s.id === me.id;
                    const editable = canManage(myRoles, s.roles || []);
                    return (
                      <div
                        key={s.id}
                        className={`relative bg-white rounded-2xl border p-5 pt-11 mt-4 transition hover:shadow-md ${isMe
                          ? "border-[#3B82F6]/45 ring-2 ring-[#3B82F6]/10"
                          : "border-black/12"
                          }`}
                      >
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2">
                          <div
                            className="w-13 h-13 rounded-full border-4 border-[#FCFCFA] flex items-center justify-center font-extrabold text-sm shadow-sm"
                            style={{
                              backgroundColor: isMe ? BRAND_BLUE : "#000000",
                              color: "#FCFCFA",
                            }}
                          >
                            {getInitials(s.name)}
                          </div>
                        </div>

                        {editable && (
                          <button
                            onClick={() => setEditTarget(s)}
                            title="Edit member"
                            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-xl flex items-center justify-center text-black/45 hover:text-[#000000] hover:bg-black/5 transition cursor-pointer"
                          >
                            <Pencil size={13} />
                          </button>
                        )}

                        <div className="text-center">
                          <p className="text-sm font-extrabold text-[#000000] truncate">
                            {s.name}
                            {isMe && (
                              <span
                                className="ml-1.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: "#3B82F61A",
                                  color: BRAND_BLUE,
                                }}
                              >
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] font-bold text-black/45 mt-0.5 tabular-nums">
                            {s.employee_id}
                          </p>

                          <div className="flex justify-center mt-2.5">
                            <RoleBadges roles={s.roles} />
                          </div>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-black/8 space-y-1.5">
                          <p className="text-xs text-black/60 font-medium flex items-center gap-2 truncate">
                            <Mail
                              size={12}
                              className="shrink-0"
                              style={{ color: BRAND_BLUE }}
                            />
                            <span className="truncate">{s.email}</span>
                          </p>
                          {s.phone && (
                            <p className="text-xs text-black/60 font-medium flex items-center gap-2">
                              <Phone
                                size={12}
                                className="shrink-0"
                                style={{ color: BRAND_BLUE }}
                              />
                              <span>{s.phone}</span>
                            </p>
                          )}
                          <div className="pt-1 flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${s.status === "active"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-600"
                                }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${s.status === "active"
                                  ? "bg-emerald-500"
                                  : "bg-rose-500"
                                  }`}
                              />
                              {s.status === "active" ? "Active" : "Suspended"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {canAdd(myRoles) && (
                    <button
                      onClick={() => setShowAdd(true)}
                      className="mt-4 min-h-[210px] rounded-2xl border-2 border-dashed border-black/15 bg-white/60 hover:bg-white hover:border-[#3B82F6] transition flex flex-col items-center justify-center gap-3 p-6 group cursor-pointer"
                    >
                      <div className="w-14 h-14 rounded-full bg-white border border-black/12 group-hover:bg-[#000000] group-hover:text-[#FCFCFA] group-hover:border-[#000000] flex items-center justify-center transition shadow-xs">
                        <Plus size={22} strokeWidth={2.2} />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-extrabold text-[#000000]">
                          Add Team Member
                        </p>
                        <p className="text-[11px] font-medium text-black/45 mt-0.5">
                          Grant admin panel access
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
            <aside className="xl:col-span-4 xl:sticky xl:top-6">
              <div className="bg-white rounded-3xl border border-black/12 p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#000000]">
                    My Profile
                  </h2>
                  {canManage(myRoles, myRoles) && (
                    <button
                      onClick={() => setEditTarget(me)}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl bg-[#FCFCFA] border border-black/12 text-[#000000] hover:border-[#000000] transition cursor-pointer"
                    >
                      <Pencil size={11} />
                      Edit
                    </button>
                  )}
                </div>

                <div className="flex flex-col items-center text-center pt-1">
                  <div className="relative">
                    <div
                      className="w-22 h-22 rounded-full flex items-center justify-center text-2xl font-extrabold text-[#FCFCFA] ring-4 ring-[#3B82F6]/20"
                      style={{ backgroundColor: "#000000" }}
                    >
                      {getInitials(me?.name)}
                    </div>
                    <span
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center text-white border-2 border-white"
                      style={{ backgroundColor: BRAND_BLUE }}
                      title="Verified Admin"
                    >
                      <ShieldCheck size={14} />
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold text-[#000000] mt-4">
                    {me?.name || "Admin User"}
                  </h3>
                  <p className="text-xs font-bold text-black/45 mt-0.5 tabular-nums">
                    {me?.employee_id || "—"}
                  </p>

                  <div className="mt-3 flex justify-center">
                    <RoleBadges roles={myRoles} />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FCFCFA] border border-black/10 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-black/50 flex items-center gap-1.5">
                      <KeyRound size={13} style={{ color: BRAND_BLUE }} />
                      Access Tier
                    </span>
                    <span className="font-extrabold text-[#000000]">
                      {myRoles.some((r) => TOP_TIER.includes(r))
                        ? "Top-Tier Full Access"
                        : myRoles.some((r) => MID_TIER.includes(r))
                          ? "Department Lead"
                          : "Standard Staff"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-black/50 flex items-center gap-1.5">
                      <Hash size={13} style={{ color: BRAND_BLUE }} />
                      Employee ID
                    </span>
                    <span className="font-extrabold text-[#000000] tabular-nums">
                      {me?.employee_id || "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-black/50 flex items-center gap-1.5">
                      <Sparkles size={13} style={{ color: BRAND_BLUE }} />
                      Account Status
                    </span>
                    <span className="font-extrabold text-emerald-600 capitalize">
                      {me?.status || "Active"}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45">
                    Contact Details
                  </p>
                  <div className="rounded-2xl border border-black/10 divide-y divide-black/8 overflow-hidden">
                    <div className="px-4 py-3 flex items-center gap-3">
                      <Mail
                        size={14}
                        className="shrink-0"
                        style={{ color: BRAND_BLUE }}
                      />
                      <span className="text-xs font-bold text-[#000000] truncate">
                        {me?.email || "—"}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center gap-3">
                      <Phone
                        size={14}
                        className="shrink-0"
                        style={{ color: BRAND_BLUE }}
                      />
                      <span className="text-xs font-bold text-[#000000]">
                        {me?.phone || "No phone added"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-black/45">
                      Active Roster ({activeCount})
                    </p>
                    {canAdd(myRoles) && (
                      <button
                        onClick={() => setShowAdd(true)}
                        className="text-[11px] font-extrabold hover:underline cursor-pointer"
                        style={{ color: BRAND_BLUE }}
                      >
                        + Invite
                      </button>
                    )}
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {staff.slice(0, 6).map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl bg-[#FCFCFA] border border-black/8 px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-[#000000] text-[#FCFCFA] text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {getInitials(member.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#000000] truncate">
                              {member.name}
                            </p>
                            <p className="text-[10.5px] font-semibold text-black/45 truncate">
                              {(member.roles || ["Staff"]).join(", ")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${member.status === "active"
                            ? "bg-emerald-500"
                            : "bg-rose-500"
                            }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {showAdd && (
        <AddStaffModal
          currentRoles={myRoles}
          takenUniqueRoles={takenUniqueRoles}
          allExistingRoles={allExistingRoles}
          existingIds={existingIds}
          onClose={() => setShowAdd(false)}
          onCreated={loadStaff}
        />
      )}

      {editTarget && (
        <EditStaffModal
          staff={editTarget}
          currentRoles={myRoles}
          takenUniqueRoles={takenUniqueRoles}
          allExistingRoles={allExistingRoles}
          isSelf={editTarget.id === me.id}
          canDelete={editTarget.id !== me.id}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            loadStaff();
          }}
          onDeleted={() => {
            setEditTarget(null);
            loadStaff();
          }}
        />
      )}
    </div>
  );
}