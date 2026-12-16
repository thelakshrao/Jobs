"use client";
import { useEffect } from "react";
import { X } from "lucide-react";

export const Spinner = () => (
    <div className="flex items-center justify-center min-h-[70vh] bg-white">
        <div className="w-7 h-7 border-[3px] border-[#3B82F6] border-t-transparent rounded-full animate-spin" />
    </div>
);

export function MobileDrawer({ onClose, breakpoint, hideClass, bodyClass = "", children }) {
    useEffect(() => {
        const onResize = () => window.innerWidth >= breakpoint && onClose();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, [breakpoint, onClose]);

    return (
        <>
            <div className={`fixed inset-0 z-40 bg-black/40 ${hideClass}`} onClick={onClose} />
            <div
                className={`fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl overflow-hidden bg-[#FCFCFA] ${hideClass}`}
                style={{ maxHeight: "92vh", boxShadow: "0 -8px 40px rgba(0,0,0,0.18)" }}
            >
                <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0 bg-[#FCFCFA]">
                    <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto" />
                    <button type="button" onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-[#EFEFEA]">
                        <X size={16} className="text-black" />
                    </button>
                </div>
                <div className={`overflow-y-auto overscroll-contain flex-1 pb-6 ${bodyClass}`}>{children}</div>
            </div>
        </>
    );
}