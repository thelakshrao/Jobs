"use client";
import { useEffect } from "react";

export default function Drawer({
    open,
    onClose,
    right = 0,
    width = 440,
    zIndex = 50,
    isTopMost = true,
    children,
}) {
    useEffect(() => {
        if (!open || !isTopMost) return;
        const handleEsc = (e) => {
            if (e.key === "Escape") {
                e.stopImmediatePropagation();
                onClose?.();
            }
        };
        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [open, isTopMost, onClose]);

    if (!open) return null;

    return (
        <>
            {right === 0 && (
                <div
                    onClick={onClose}
                    className="fixed inset-0 bg-black/25 backdrop-blur-[1px] transition-opacity"
                    style={{ zIndex: zIndex - 1 }}
                />
            )}

            <aside
                style={{
                    zIndex,
                    "--drawer-right": `${right}px`,
                    "--drawer-width": `${width}px`,
                }}
                className="fixed top-0 bottom-0 right-0 md:right-[var(--drawer-right)] w-full md:w-[var(--drawer-width)] bg-white border-l border-[#ECECE7] shadow-2xl flex flex-col overflow-hidden transition-transform duration-200"
            >
                {children}
            </aside>
        </>
    );
}