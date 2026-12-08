"use client";

import { BLUE } from "./shared";

export default function RoleVisualCard({ profile, about }) {
    return (
        <div className="flex flex-col gap-4 w-full">
            <div
                className="rounded-[24px] bg-[#FCFCFA] p-5 flex items-center gap-3.5"
                style={{
                    border: "1px solid #EFEFEA",
                    boxShadow: "0 2px 14px rgba(15,23,42,0.03)",
                }}
            >
                {profile?.photoURL ? (
                    <img
                        src={profile.photoURL}
                        alt={profile.name || "Profile"}
                        className="w-12 h-12 rounded-full object-cover shrink-0 bg-white"
                        style={{ border: "1.5px solid #E5E5DF" }}
                    />
                ) : (
                    <div
                        className="w-12 h-12 rounded-full flex items-center justify-center text-base font-bold text-white shrink-0"
                        style={{ backgroundColor: BLUE }}
                    >
                        {profile?.name?.slice(0, 1).toUpperCase() || "?"}
                    </div>
                )}

                <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-[#141413] truncate">
                        {profile?.name || "Your Name"}
                    </p>
                    <p className="text-[12.5px] font-medium text-[#6E6E6A] truncate mt-0.5">
                        {profile?.title || about?.currentRole || "Designation"}
                    </p>
                </div>
            </div>
        </div>
    );
}