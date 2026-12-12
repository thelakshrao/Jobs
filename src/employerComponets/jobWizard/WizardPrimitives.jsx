"use client";
import { useState } from "react";
import {
    Check,
    Search,
    Plus,
    X,
    MapPin,
    Clock,
    IndianRupee,
    Briefcase,
    Utensils,
    Home,
    Phone,
    MessageCircle,
    Sparkles,
    AlertCircle,
    Eye,
    ChevronUp,
} from "lucide-react";

export function cls(...args) {
    return args.filter(Boolean).join(" ");
}

export function StepRail({ steps, current, completedSteps, errorSteps, onStepClick, title, subtitle, autosaveLabel }) {
    return (
        <aside className="hidden lg:flex flex-col justify-between w-70 shrink-0 bg-white border-r border-[#E8E8E3] px-6 py-7 min-h-[calc(100vh-3.5rem)] sticky top-14 self-start">
            <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-2">
                    Jobs Abroad · Employer
                </span>
                <h1 className="text-[22px] font-semibold text-[#0A0A0A] tracking-tight leading-snug">
                    {title}
                </h1>
                <p className="text-[13px] text-[#6B7280] mt-1 leading-relaxed">
                    {subtitle}
                </p>

                <nav aria-label="Posting steps" className="mt-8 space-y-2">
                    {steps.map((s) => {
                        const isCurrent = current === s.id;
                        const isDone = completedSteps.includes(s.id) && !isCurrent;
                        const hasError = errorSteps.includes(s.id);
                        const canClick = isDone || s.id < current;

                        return (
                            <button
                                key={s.id}
                                type="button"
                                disabled={!canClick && !isCurrent}
                                onClick={() => canClick && onStepClick(s.id)}
                                className={cls(
                                    "w-full text-left flex items-start gap-3.5 px-3.5 py-3 rounded-xl border transition-all duration-150",
                                    isCurrent
                                        ? "bg-[#FCFCFA] border-[#0A0A0A]"
                                        : isDone
                                            ? "bg-white border-transparent hover:bg-[#FCFCFA] cursor-pointer"
                                            : "bg-white border-transparent opacity-65 cursor-default"
                                )}
                            >
                                <div className="relative mt-0.5 shrink-0">
                                    <span
                                        className={cls(
                                            "w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors",
                                            isCurrent
                                                ? "bg-[#0A0A0A] text-white"
                                                : isDone
                                                    ? "bg-[#3B82F6] text-white"
                                                    : "bg-white border border-[#E8E8E3] text-[#6B7280]"
                                        )}
                                    >
                                        {isDone ? <Check size={14} strokeWidth={2.5} /> : s.id}
                                    </span>
                                    {hasError && (
                                        <span
                                            title="Has missing required fields"
                                            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white"
                                        />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className={cls("text-[14px] font-semibold leading-tight", isCurrent ? "text-[#0A0A0A]" : "text-[#0A0A0A]")}>
                                        {s.label}
                                    </p>
                                    <p className="text-[12px] text-[#6B7280] mt-0.5 truncate">
                                        {s.desc}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </nav>
            </div>

            <div className="pt-6 border-t border-[#E8E8E3] flex items-center justify-between text-xs text-[#6B7280]">
                <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {autosaveLabel || "Draft ready"}
                </span>
                <a href="/contact" className="text-[#3B82F6] font-medium hover:underline">
                    Need help?
                </a>
            </div>
        </aside>
    );
}

export function StepProgress({ current, total, stepTitle, errorSteps, onStepClick }) {
    const pct = Math.round((current / total) * 100);
    return (
        <div className="mb-6">
            <div className="w-full h-1.5 bg-[#E8E8E3] rounded-full overflow-hidden mb-3">
                <div
                    className="h-full bg-[#3B82F6] rounded-full transition-all duration-150"
                    style={{ width: `${pct}%` }}
                />
            </div>
            <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-[#6B7280]">
                    Step {current} of {total}
                    <span className="lg:hidden"> · {stepTitle}</span>
                </p>
                <div className="flex lg:hidden items-center gap-1.5">
                    {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
                        <button
                            key={n}
                            type="button"
                            onClick={() => n < current && onStepClick(n)}
                            className={cls(
                                "w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center relative",
                                n === current
                                    ? "bg-[#0A0A0A] text-white"
                                    : n < current
                                        ? "bg-[#3B82F6] text-white"
                                        : "bg-white border border-[#E8E8E3] text-[#6B7280]"
                            )}
                        >
                            {n < current ? <Check size={11} /> : n}
                            {errorSteps.includes(n) && (
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#DC2626]" />
                            )}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function FieldCard({ title, subtitle, children }) {
    return (
        <section className="bg-white rounded-2xl border border-[#E8E8E3] p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-5">
            {(title || subtitle) && (
                <div className="border-b border-[#E8E8E3] pb-3.5">
                    <h3 className="text-[18px] font-semibold text-[#0A0A0A] leading-snug">{title}</h3>
                    {subtitle && <p className="text-[13px] text-[#6B7280] mt-0.5">{subtitle}</p>}
                </div>
            )}
            {children}
        </section>
    );
}

export function Field({ label, subLabel, optional, helper, error, htmlFor, children }) {
    return (
        <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor={htmlFor} className="text-[14px] font-medium text-[#0A0A0A]">
                    {label}
                    {subLabel && <span className="text-[#6B7280] font-normal ml-1.5">({subLabel})</span>}
                </label>
                {optional && (
                    <span className="text-[11px] font-medium text-[#6B7280] bg-[#FCFCFA] border border-[#E8E8E3] px-2 py-0.5 rounded-md">
                        Optional
                    </span>
                )}
            </div>
            {helper && <p className="text-[13px] text-[#6B7280] mb-2 leading-snug">{helper}</p>}
            {children}
            {error && (
                <p role="alert" className="text-[12.5px] font-medium text-[#DC2626] mt-1.5 flex items-center gap-1">
                    <AlertCircle size={13} className="shrink-0" />
                    {error}
                </p>
            )}
        </div>
    );
}

export function Input({ error, className, ...props }) {
    return (
        <input
            className={cls(
                "w-full min-h-12 px-3.5 py-2.5 text-[14px] text-[#0A0A0A] bg-white rounded-[10px] border transition-all duration-150",
                "placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6]",
                error ? "border-[#DC2626]" : "border-[#E8E8E3]",
                className
            )}
            {...props}
        />
    );
}

export function ChoiceTile({ selected, onClick, icon: Icon, title, subtitle, badge }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className={cls(
                "relative text-left p-4 rounded-xl border transition-all duration-150 min-h-14 flex items-start gap-3 cursor-pointer",
                selected
                    ? "bg-[#FCFCFA] border-[#0A0A0A] ring-1 ring-[#0A0A0A]"
                    : "bg-white border-[#E8E8E3] hover:border-[#0A0A0A]/40"
            )}
        >
            {Icon && (
                <div
                    className={cls(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
                        selected ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "bg-[#FCFCFA] text-[#0A0A0A] border-[#E8E8E3]"
                    )}
                >
                    <Icon size={18} />
                </div>
            )}
            <div className="min-w-0 flex-1 pr-5">
                <p className="text-[14px] font-semibold text-[#0A0A0A] leading-snug">{title}</p>
                {subtitle && <p className="text-[12.5px] text-[#6B7280] mt-0.5 leading-snug">{subtitle}</p>}
                {badge && (
                    <span className="inline-block mt-1.5 text-[11px] font-medium text-[#6B7280] bg-[#FCFCFA] border border-[#E8E8E3] px-2 py-0.5 rounded-md">
                        {badge}
                    </span>
                )}
            </div>
            <span
                className={cls(
                    "absolute top-3.5 right-3.5 w-5 h-5 rounded-full flex items-center justify-center border transition-colors",
                    selected ? "bg-[#0A0A0A] border-[#0A0A0A] text-white" : "border-[#E8E8E3] bg-white"
                )}
            >
                {selected && <Check size={11} strokeWidth={3} />}
            </span>
        </button>
    );
}

// clearable: clicking the selected option again un-selects it (use only on optional fields)
export function SegmentedControl({ options, value, onChange, large, clearable }) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map((opt) => {
                const optVal = typeof opt === "string" ? opt : opt.id;
                const optLabel = typeof opt === "string" ? opt : opt.label;
                const selected = value === optVal;
                return (
                    <button
                        key={optVal}
                        type="button"
                        onClick={() => onChange(clearable && selected ? "" : optVal)}
                        aria-pressed={selected}
                        className={cls(
                            "rounded-[10px] border font-medium transition-all duration-150 cursor-pointer",
                            large ? "min-h-12 px-4 py-2.5 text-[14px]" : "min-h-10 px-3.5 py-2 text-[13px]",
                            selected
                                ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                                : "bg-white text-[#0A0A0A] border-[#E8E8E3] hover:border-[#0A0A0A]/40"
                        )}
                    >
                        {optLabel}
                    </button>
                );
            })}
        </div>
    );
}

export function SearchableSelect({ options, value, onChange, placeholder, allowCustom, customLabel, error }) {
    const [search, setSearch] = useState("");
    const [open, setOpen] = useState(false);
    const [customVal, setCustomVal] = useState("");
    const [addingCustom, setAddingCustom] = useState(false);

    const filtered = options.filter((o) => o.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="relative">
            <button
                type="button"
                onClick={() => setOpen((p) => !p)}
                className={cls(
                    "w-full min-h-12 px-3.5 py-2.5 text-[14px] bg-white rounded-[10px] border flex items-center justify-between text-left transition-all",
                    "focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6]",
                    error ? "border-[#DC2626]" : "border-[#E8E8E3]"
                )}
            >
                <span className={value ? "text-[#0A0A0A] font-medium" : "text-[#9CA3AF]"}>
                    {value || placeholder}
                </span>
                <Search size={15} className="text-[#6B7280] shrink-0" />
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 z-40 mt-1.5 bg-white rounded-xl border border-[#E8E8E3] shadow-lg overflow-hidden">
                        <div className="p-2 border-b border-[#E8E8E3]">
                            <input
                                autoFocus
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Type to filter..."
                                className="w-full px-3 py-2 text-[13px] text-[#0A0A0A] bg-[#FCFCFA] border border-[#E8E8E3] rounded-lg outline-none focus:border-[#3B82F6]"
                            />
                        </div>
                        <div className="max-h-52 overflow-y-auto divide-y divide-[#FCFCFA]">
                            {filtered.map((opt) => (
                                <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                        onChange(opt);
                                        setOpen(false);
                                        setSearch("");
                                    }}
                                    className={cls(
                                        "w-full text-left px-3.5 py-2.5 text-[13.5px] flex items-center justify-between hover:bg-[#FCFCFA]",
                                        value === opt ? "font-semibold text-[#0A0A0A] bg-[#FCFCFA]" : "text-[#0A0A0A]"
                                    )}
                                >
                                    <span>{opt}</span>
                                    {value === opt && <Check size={14} className="text-[#3B82F6]" />}
                                </button>
                            ))}
                            {filtered.length === 0 && (
                                <p className="px-4 py-3 text-[13px] text-[#6B7280]">No matches</p>
                            )}
                        </div>
                        {allowCustom && (
                            <div className="p-2 border-t border-[#E8E8E3] bg-[#FCFCFA]">
                                {!addingCustom ? (
                                    <button
                                        type="button"
                                        onClick={() => setAddingCustom(true)}
                                        className="flex items-center gap-1.5 text-[13px] font-medium text-[#3B82F6] px-2 py-1"
                                    >
                                        <Plus size={14} /> Add custom {customLabel || "option"}
                                    </button>
                                ) : (
                                    <div className="flex gap-2">
                                        <input
                                            autoFocus
                                            type="text"
                                            value={customVal}
                                            onChange={(e) => setCustomVal(e.target.value)}
                                            placeholder={`Enter ${customLabel || "value"}`}
                                            className="flex-1 px-3 py-1.5 text-[13px] bg-white border border-[#E8E8E3] rounded-lg outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (customVal.trim()) {
                                                    onChange(customVal.trim());
                                                    setOpen(false);
                                                    setAddingCustom(false);
                                                    setCustomVal("");
                                                }
                                            }}
                                            className="px-3 py-1.5 bg-[#0A0A0A] text-white text-xs font-semibold rounded-lg"
                                        >
                                            Add
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

export function SkillTagInput({ tags, onChange, placeholder }) {
    const [input, setInput] = useState("");
    const addTag = (raw) => {
        const clean = raw.trim();
        if (!clean || tags.includes(clean)) return;
        onChange([...tags, clean]);
        setInput("");
    };

    return (
        <div className="bg-white border border-[#E8E8E3] rounded-[10px] p-2.5 focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#3B82F6]/30">
            <div className="flex flex-wrap gap-1.5 mb-2">
                {tags.map((t) => (
                    <span
                        key={t}
                        className="inline-flex items-center gap-1.5 bg-[#FCFCFA] border border-[#E8E8E3] text-[#0A0A0A] text-xs font-medium px-2.5 py-1 rounded-lg"
                    >
                        {t}
                        <button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} className="text-[#6B7280] hover:text-[#DC2626]">
                            <X size={12} />
                        </button>
                    </span>
                ))}
            </div>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            addTag(input);
                        }
                    }}
                    placeholder={placeholder || "Type skill and press Enter..."}
                    className="flex-1 text-[14px] text-[#0A0A0A] placeholder:text-[#9CA3AF] outline-none px-1"
                />
                {input.trim() && (
                    <button
                        type="button"
                        onClick={() => addTag(input)}
                        className="px-3 py-1 bg-[#0A0A0A] text-white text-xs font-semibold rounded-lg"
                    >
                        Add
                    </button>
                )}
            </div>
        </div>
    );
}

export function LivePreviewCard({ form, companyName, tip }) {
    const isSkilled = form.hiringTrack === "skilled";
    const locationText =
        form.workType === "Remote"
            ? "Remote"
            : [form.city, form.state].filter(Boolean).join(", ") || "Location not set";

    const payText = (() => {
        const sym = form.currencySymbol || "₹";
        if (form.payStructure === "Negotiable") return "Pay: Negotiable";
        if (form.payStructure === "Salary Range" && form.salaryMin && form.salaryMax) {
            return `${sym}${Number(form.salaryMin).toLocaleString()} – ${sym}${Number(form.salaryMax).toLocaleString()} ${form.salaryUnit}`;
        }
        if ((form.payStructure === "Fixed" || isSkilled) && form.fixedSalary) {
            return `${sym}${Number(form.fixedSalary).toLocaleString()} ${form.salaryUnit}`;
        }
        if (form.payStructure === "Hourly" && form.hourlyRate) {
            return `${sym}${form.hourlyRate} / hr`;
        }
        return "Pay not set";
    })();

    const providedChips = isSkilled
        ? form.skilled?.facilities || []
        : form.perks || [];

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E8E8E3] p-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        Live preview · what applicants see
                    </span>
                    {form.urgency === "Urgent" && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            Urgent
                        </span>
                    )}
                </div>

                <h4 className="text-[17px] font-semibold text-[#0A0A0A] leading-snug">
                    {form.title || (isSkilled && form.skilled?.workerType) || "Job title appears here"}
                </h4>
                <p className="text-[13px] text-[#6B7280] mt-0.5">{companyName || "Your Company"}</p>

                <div className="mt-4 pt-3.5 border-t border-[#E8E8E3] space-y-2 text-[13px]">
                    <div className="flex items-center gap-2 font-semibold text-[#0A0A0A]">
                        <IndianRupee size={14} className="text-[#6B7280] shrink-0" />
                        <span>{payText}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#0A0A0A]">
                        <MapPin size={14} className="text-[#6B7280] shrink-0" />
                        <span>{locationText}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#0A0A0A]">
                        <Briefcase size={14} className="text-[#6B7280] shrink-0" />
                        <span>
                            {form.jobType || "Job type"} · Start: {form.jobStartDate || "Immediately"}
                        </span>
                    </div>
                    {isSkilled && form.skilled?.shift && (
                        <div className="flex items-center gap-2 text-[#0A0A0A]">
                            <Clock size={14} className="text-[#6B7280] shrink-0" />
                            <span>{form.skilled.shift}</span>
                        </div>
                    )}
                </div>

                {providedChips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3.5">
                        {providedChips.slice(0, 4).map((c) => (
                            <span
                                key={c}
                                className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2.5 py-1 rounded-lg bg-[#FCFCFA] border border-[#E8E8E3] text-[#0A0A0A]"
                            >
                                {c.includes("Food") && <Utensils size={11} />}
                                {c.includes("Stay") && <Home size={11} />}
                                {c}
                            </span>
                        ))}
                    </div>
                )}

                <div className="mt-4 pt-3.5 border-t border-[#E8E8E3] flex items-center gap-2">
                    <div className="flex-1 py-2 text-center rounded-xl bg-[#0A0A0A] text-white text-xs font-semibold">
                        Apply now
                    </div>
                    {form.contactMethods?.includes("call") && (
                        <span className="p-2 rounded-xl border border-[#E8E8E3] text-[#0A0A0A]" title="Call enabled">
                            <Phone size={14} />
                        </span>
                    )}
                    {form.contactMethods?.includes("whatsapp") && (
                        <span className="p-2 rounded-xl border border-[#E8E8E3] text-[#0A0A0A]" title="WhatsApp enabled">
                            <MessageCircle size={14} />
                        </span>
                    )}
                </div>
            </div>

            {tip && (
                <div className="bg-white rounded-2xl border border-[#E8E8E3] p-4">
                    <p className="text-xs font-semibold text-[#0A0A0A] flex items-center gap-1.5 mb-1">
                        <Sparkles size={13} className="text-[#6B7280]" />
                        Quick tip
                    </p>
                    <p className="text-[12.5px] text-[#6B7280] leading-relaxed">{tip}</p>
                </div>
            )}
        </div>
    );
}

export function MobilePreviewDrawer({ form, companyName }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="xl:hidden mb-4">
            <button
                type="button"
                onClick={() => setOpen((p) => !p)}
                className="w-full flex items-center justify-between px-4 py-3 bg-white border border-[#E8E8E3] rounded-xl text-[13px] font-semibold text-[#0A0A0A]"
            >
                <span className="flex items-center gap-2">
                    <Eye size={15} className="text-[#6B7280]" />
                    Applicant Card Preview
                </span>
                <ChevronUp size={15} className={cls("transition-transform", !open && "rotate-180")} />
            </button>
            {open && (
                <div className="mt-2">
                    <LivePreviewCard form={form} companyName={companyName} />
                </div>
            )}
        </div>
    );
}

export function StickyFooter({
    step,
    totalSteps,
    onSaveDraft,
    onBack,
    onNext,
    onPublish,
    saving,
    publishing,
    canPublish,
    publishNote,
}) {
    const isLast = step === totalSteps;
    return (
        <footer className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-xs border-t border-[#E8E8E3] px-4 sm:px-8 py-3.5 mt-8">
            <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={onSaveDraft}
                    disabled={saving}
                    className="min-h-11 px-4 py-2 rounded-xl border border-[#0A0A0A] bg-white text-[#0A0A0A] text-[13.5px] font-semibold hover:bg-[#FCFCFA] transition-colors disabled:opacity-50 cursor-pointer"
                >
                    {saving ? "Saving…" : "Save as Draft"}
                </button>

                <div className="flex items-center gap-3">
                    {step > 1 && (
                        <button
                            type="button"
                            onClick={onBack}
                            className="min-h-11 px-4 py-2 text-[14px] font-medium text-[#6B7280] hover:text-[#0A0A0A] transition-colors cursor-pointer"
                        >
                            Back
                        </button>
                    )}
                    {!isLast ? (
                        <button
                            type="button"
                            onClick={onNext}
                            className="min-h-12 px-6 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                        >
                            Next
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onPublish}
                            disabled={publishing || !canPublish}
                            title={!canPublish ? publishNote : undefined}
                            className="min-h-12 px-7 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[14px] font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {publishing ? "Publishing…" : "Publish job"}
                        </button>
                    )}
                </div>
            </div>
        </footer>
    );
}