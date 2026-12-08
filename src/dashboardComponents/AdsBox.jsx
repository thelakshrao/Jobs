"use client";

const HEIGHTS = {
    default: "min-h-[280px]",
    compact: "min-h-[220px]",
    wide: "min-h-[140px]",
    mini: "min-h-[110px]",
};

export default function AdsBox({ variant = "default" }) {
    return (
        <div
            className={`rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] flex items-center justify-center uppercase ${HEIGHTS[variant] || HEIGHTS.default
                } ${variant === "default" ? "p-5" : "p-3"}`}
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <span className="text-[13px] font-bold tracking-widest text-[#4A4A48]">
                ADS
            </span>
        </div>
    );
}