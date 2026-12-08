"use client";

import { useState, useRef } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  IoCameraOutline,
  IoLocationOutline,
  IoCallOutline,
  IoSchoolOutline,
  IoBriefcaseOutline,
  IoCashOutline,
  IoAddOutline,
  IoTrashOutline,
  IoPencilOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoPersonOutline,
} from "react-icons/io5";
import { BLUE, BLUE_BG } from "./shared";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

async function uploadPhoto(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", UPLOAD_PRESET);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: fd }
  );
  if (!res.ok) throw new Error("Upload failed");
  return (await res.json()).secure_url;
}

function InfoRow({ icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-[#EFEFEA]">
      <div className="shrink-0 mt-0.5 text-[#7A7A75]">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider mb-0.5 text-[#8A8A84]">
          {label}
        </p>
        <p className="text-sm font-semibold text-[#141413]">{value}</p>
      </div>
    </div>
  );
}

function EmployerCard({ emp, onEdit, onDelete, isOwner }) {
  return (
    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white border border-[#EFEFEA]">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-white text-sm shrink-0"
        style={{ backgroundColor: BLUE }}
      >
        {emp.company ? emp.company[0].toUpperCase() : "#"}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-[#141413]">
          {emp.role || "Role not specified"}
        </p>
        <p className="text-xs font-semibold" style={{ color: BLUE }}>
          {emp.company || "Company not specified"}
        </p>
        <div className="flex items-center gap-3 mt-0.5 text-xs text-[#6E6E6A]">
          {emp.years && <span>⏱ {emp.years}</span>}
          {emp.phone && <span>📞 {emp.phone}</span>}
        </div>
      </div>
      {isOwner && (
        <div className="flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onEdit}
            className="w-7 h-7 rounded-full bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center text-[#4A4A48] hover:text-black cursor-pointer"
          >
            <IoPencilOutline size={13} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="w-7 h-7 rounded-full bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center text-red-500 cursor-pointer"
          >
            <IoTrashOutline size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

function EmployerForm({ value, onChange, onSave, onCancel }) {
  return (
    <div
      className="flex flex-col gap-2.5 p-4 rounded-2xl bg-white"
      style={{ border: `1.5px solid ${BLUE}` }}
    >
      {[
        { key: "company", placeholder: "Company / Employer name" },
        { key: "role", placeholder: "Your role (e.g. Driver, Cook, Helper)" },
        { key: "years", placeholder: "How long? (e.g. 2 years, 6 months)" },
        { key: "phone", placeholder: "Employer phone (optional)" },
      ].map(({ key, placeholder }) => (
        <input
          key={key}
          value={value[key] || ""}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
          placeholder={placeholder}
          className="w-full rounded-xl px-3 py-2.5 text-sm outline-none bg-[#FCFCFA] border border-[#E5E5DF] text-[#141413]"
        />
      ))}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onSave}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#141413] hover:opacity-90 cursor-pointer"
        >
          <IoCheckmarkOutline size={13} /> Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#FCFCFA] text-[#4A4A48] border border-[#E5E5DF] cursor-pointer"
        >
          <IoCloseOutline size={13} /> Cancel
        </button>
      </div>
    </div>
  );
}

export default function SimpleProfileCard({
  profile,
  simpleEmployers = [],
  uid,
  onUpdate,
}) {
  const isOwner = !!uid;

  const [photoUploading, setPhotoUploading] = useState(false);
  const [employers, setEmployers] = useState(simpleEmployers);
  const [addingNew, setAddingNew] = useState(false);
  const [newEmp, setNewEmp] = useState({
    company: "",
    role: "",
    years: "",
    phone: "",
  });
  const [editIdx, setEditIdx] = useState(null);
  const [editEmp, setEditEmp] = useState({});
  const fileRef = useRef(null);

  const saveEmployers = async (updated) => {
    setEmployers(updated);
    if (uid) {
      await setDoc(
        doc(db, "users", uid),
        { simpleEmployers: updated },
        { merge: true }
      );
    }
    if (onUpdate) onUpdate({ simpleEmployers: updated });
  };

  const handleAddNew = () => {
    if (!newEmp.company && !newEmp.role) return;
    saveEmployers([...employers, newEmp]);
    setNewEmp({ company: "", role: "", years: "", phone: "" });
    setAddingNew(false);
  };

  const handleEditSave = () => {
    const updated = employers.map((e, i) => (i === editIdx ? editEmp : e));
    saveEmployers(updated);
    setEditIdx(null);
    setEditEmp({});
  };

  const handleDelete = (i) => {
    saveEmployers(employers.filter((_, idx) => idx !== i));
  };

  const handlePhoto = async (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setPhotoUploading(true);
    try {
      const url = await uploadPhoto(file);
      if (uid)
        await setDoc(doc(db, "users", uid), { photoURL: url }, { merge: true });
      if (onUpdate) onUpdate({ photoURL: url });
    } catch { }
    setPhotoUploading(false);
  };

  const about = profile.about || {};

  return (
    <div
      className="rounded-3xl overflow-hidden bg-[#FCFCFA] mb-6"
      style={{
        border: "1px solid #EFEFEA",
        boxShadow: "0 4px 24px rgba(15,23,42,0.04)",
      }}
    >
      <div className="flex flex-col sm:flex-row gap-0 bg-[#FCFCFA]">
        <div
          className="flex items-center justify-center p-6 sm:p-8 shrink-0"
          style={{ backgroundColor: BLUE_BG, minWidth: 180 }}
        >
          <div className="relative">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt="profile"
                className="object-cover bg-white"
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: 36,
                  border: "4px solid white",
                  boxShadow: "0 8px 24px rgba(59,130,246,0.22)",
                }}
              />
            ) : (
              <div
                className="flex items-center justify-center font-extrabold text-white"
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: 36,
                  backgroundColor: BLUE,
                  fontSize: 52,
                  border: "4px solid white",
                  boxShadow: "0 8px 24px rgba(59,130,246,0.22)",
                }}
              >
                {profile.name?.[0]?.toUpperCase() || "?"}
              </div>
            )}

            {isOwner && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhoto(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={photoUploading}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-1 transition-all opacity-0 hover:opacity-100 cursor-pointer"
                  style={{
                    borderRadius: 36,
                    backgroundColor: "rgba(0,0,0,0.45)",
                  }}
                >
                  {photoUploading ? (
                    <svg
                      className="animate-spin"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="white"
                        strokeWidth="3"
                        strokeDasharray="28"
                        strokeDashoffset="10"
                      />
                    </svg>
                  ) : (
                    <>
                      <IoCameraOutline size={24} color="white" />
                      <span className="text-white text-[9px] font-bold">
                        CHANGE
                      </span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-center px-6 py-6 flex-1 min-w-0">
          <div className="flex items-start gap-2 flex-wrap mb-1">
            <h1 className="text-2xl font-extrabold leading-tight text-[#141413]">
              {profile.name || "Your Name"}
            </h1>
            {profile.openToWork && (
              <span className="mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]">
                ✓ Open to Work
              </span>
            )}
          </div>

          {profile.title && (
            <p className="text-base font-bold mb-3" style={{ color: BLUE }}>
              {profile.title}
            </p>
          )}

          <div className="flex flex-col gap-1">
            {profile.location && (
              <div className="flex items-center gap-2 text-sm text-[#4A4A48]">
                <IoLocationOutline size={14} className="text-[#7A7A75]" />
                {profile.location}
              </div>
            )}
            {profile.phone && (
              <div className="flex items-center gap-2 text-sm text-[#4A4A48]">
                <IoCallOutline size={14} className="text-[#7A7A75]" />
                {profile.phone}
              </div>
            )}
          </div>

          {profile.bio && (
            <p className="mt-3 text-sm leading-relaxed text-[#4A4A48]">
              {profile.bio}
            </p>
          )}
        </div>
      </div>

      <div className="px-6 py-4 border-t border-[#EFEFEA]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          <InfoRow
            icon={<IoSchoolOutline size={16} />}
            label="Education"
            value={about.education}
          />
          <InfoRow
            icon={<IoBriefcaseOutline size={16} />}
            label="Experience"
            value={about.experience}
          />
          <InfoRow
            icon={<IoCashOutline size={16} />}
            label="Expected Pay"
            value={about.expectedSalary}
          />
          <InfoRow
            icon={<IoPersonOutline size={16} />}
            label="Email"
            value={profile.email}
          />
        </div>
      </div>

      <div className="px-6 pb-6 border-t border-[#EFEFEA]">
        <div className="flex items-center justify-between py-4">
          <div>
            <p className="text-sm font-extrabold text-[#141413]">
              Past Employers
            </p>
            <p className="text-xs text-[#7A7A75]">
              {employers.length === 0
                ? "No work history added yet"
                : `${employers.length} job${employers.length > 1 ? "s" : ""} added`}
            </p>
          </div>
          {isOwner && !addingNew && editIdx === null && (
            <button
              type="button"
              onClick={() => setAddingNew(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#141413] border border-[#EFEFEA] hover:bg-[#EFEFEA] transition-colors cursor-pointer"
            >
              <IoAddOutline size={13} /> Add Job
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          {employers.map((emp, i) =>
            isOwner && editIdx === i ? (
              <EmployerForm
                key={i}
                value={editEmp}
                onChange={setEditEmp}
                onSave={handleEditSave}
                onCancel={() => {
                  setEditIdx(null);
                  setEditEmp({});
                }}
              />
            ) : (
              <EmployerCard
                key={i}
                emp={emp}
                isOwner={isOwner}
                onEdit={() => {
                  setEditIdx(i);
                  setEditEmp(emp);
                }}
                onDelete={() => handleDelete(i)}
              />
            )
          )}

          {isOwner && addingNew && (
            <EmployerForm
              value={newEmp}
              onChange={setNewEmp}
              onSave={handleAddNew}
              onCancel={() => {
                setAddingNew(false);
                setNewEmp({ company: "", role: "", years: "", phone: "" });
              }}
            />
          )}

          {employers.length === 0 && !addingNew && (
            <div className="flex flex-col items-center gap-2 py-8 rounded-2xl bg-white border border-dashed border-[#E5E5DF]">
              <IoBriefcaseOutline size={28} className="text-[#9A9A94]" />
              <p className="text-sm font-semibold text-[#7A7A75]">
                No past employers added
              </p>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setAddingNew(true)}
                  className="text-xs font-bold px-4 py-2 rounded-full mt-1 bg-[#141413] text-white hover:opacity-90 cursor-pointer"
                >
                  + Add your first job
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}