"use client";

import Link from "next/link";
import Logo from "@/images/logo.png";

export default function EmployerFooterLinks() {
    const logoSrc = typeof Logo === "string" ? Logo : Logo?.src;

    return (
        <footer
            className="px-4 pt-6 pb-8 flex flex-col items-center text-center select-none shrink-0 gap-2.5"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] font-medium text-[#6E6E6A]">
                <Link href="/about" className="hover:text-[#141413] hover:underline transition-colors">
                    About
                </Link>
                <Link href="/help" className="hover:text-[#141413] hover:underline transition-colors">
                    Help Center
                </Link>
                <Link href="/privacy-policy" className="hover:text-[#141413] hover:underline transition-colors">
                    Privacy Policy
                </Link>
                <Link href="/terms" className="hover:text-[#141413] hover:underline transition-colors">
                    Terms &amp; Conditions
                </Link>
                <Link href="/refund-policy" className="hover:text-[#141413] hover:underline transition-colors">
                    Refund Policy
                </Link>
            </div>

            {logoSrc && (
                <img src={logoSrc} alt="Jobs Abroad" className="h-6 w-auto object-contain mt-0.5" />
            )}

            <span className="text-[11px] font-medium text-[#4A4A48]">
                Jobs Abroad All Rights Reserved © 2026
            </span>
        </footer>
    );
}