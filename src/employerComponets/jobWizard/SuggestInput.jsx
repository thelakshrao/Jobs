"use client";
import { useState, useRef, useEffect } from "react";
import { Input, cls } from "./WizardPrimitives";

// Text input with a small suggestion list that appears ONLY while typing.
// Same look as SearchableSelect (white card, soft border, shadow), opens right under the input.
function findMatches(options, text, max) {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/);
    const starts = [], words = [];
    for (const o of options) {
        const l = o.toLowerCase();
        if (l === q) continue;
        if (l.startsWith(q)) starts.push(o);
        else {
            const w = l.split(/[\s/&()-]+/);
            if (tokens.every((t) => w.some((x) => x.startsWith(t)))) words.push(o);
        }
    }
    return [...starts, ...words].slice(0, max);
}

export default function SuggestInput({ value, onChange, options, placeholder, max = 8 }) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const box = useRef(null);
    const matches = findMatches(options, value || "", max);
    const show = open && matches.length > 0;

    useEffect(() => {
        const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, []);

    const pick = (o) => { onChange(o); setOpen(false); };

    const onKeyDown = (e) => {
        if (!show) return;
        if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % matches.length); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + matches.length) % matches.length); }
        else if (e.key === "Enter") { e.preventDefault(); pick(matches[active]); }
        else if (e.key === "Escape") setOpen(false);
    };

    return (
        <div ref={box} className="relative">
            <Input
                value={value}
                autoComplete="off"
                placeholder={placeholder}
                onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }}
                onKeyDown={onKeyDown}
            />
            {show && (
                <div className="absolute top-full left-0 right-0 z-40 mt-1.5 bg-white rounded-xl border border-[#E8E8E3] shadow-lg overflow-hidden">
                    <div className="max-h-56 overflow-y-auto divide-y divide-[#FCFCFA]">
                        {matches.map((o, i) => (
                            <button
                                key={o}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onMouseEnter={() => setActive(i)}
                                onClick={() => pick(o)}
                                className={cls(
                                    "w-full text-left px-3.5 py-2.5 text-[13.5px] text-[#0A0A0A] cursor-pointer",
                                    i === active ? "bg-[#FCFCFA]" : "bg-white"
                                )}
                            >
                                {o}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}