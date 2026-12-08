"use client";

import Link from "next/link";
import mainLogo from "@/images/mainlogo.png";

export default function DashboardFooterLinks({ variant = "default" }) {
    const logoSrc = typeof mainLogo === "string" ? mainLogo : mainLogo?.src;
    const compact = variant !== "default";

    return (
        <footer
            className={`px-3 flex flex-col items-center text-center normal-case select-none shrink-0 ${compact ? "pt-1 pb-6 gap-3" : "pt-1 pb-4 gap-2.5"
                }`}
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <div
                className={`flex flex-wrap items-center justify-center font-medium text-[#6E6E6A] ${compact
                        ? "gap-x-2.5 gap-y-1 text-[10.5px]"
                        : "gap-x-3.5 gap-y-1.5 text-[11.5px]"
                    }`}
            >
                <Link
                    href="/about"
                    className="hover:text-[#141413] hover:underline transition-colors"
                >
                    About
                </Link>
                <Link
                    href="/help"
                    className="hover:text-[#141413] hover:underline transition-colors"
                >
                    Help Center
                </Link>
                <Link
                    href="/privacy-policy"
                    className="hover:text-[#141413] hover:underline transition-colors"
                >
                    Privacy Policy
                </Link>
                <Link
                    href="/terms"
                    className="hover:text-[#141413] hover:underline transition-colors"
                >
                    Terms &amp; Conditions
                </Link>
                <Link
                    href="/refund-policy"
                    className="hover:text-[#141413] hover:underline transition-colors"
                >
                    Refund Policy
                </Link>
            </div>

            <div className="flex flex-col items-center justify-center pt-1 gap-1.5">
                {logoSrc && (
                    <img
                        src={logoSrc}
                        alt="Jobs Abroad"
                        className={`w-auto object-contain ${variant === "stacked" ? "h-5" : "h-6"
                            }`}
                    />
                )}
                <span
                    className={`font-medium text-[#4A4A48] ${variant === "stacked" ? "text-[10px]" : "text-[11px]"
                        }`}
                >
                    Jobs Abroad All Rights Reserved © 2026
                </span>
            </div>
        </footer>
    );
}