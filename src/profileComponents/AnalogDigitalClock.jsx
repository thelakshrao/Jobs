"use client";

import { useEffect, useState } from "react";

export default function AnalogDigitalClock() {
    const [now, setNow] = useState(null);

    useEffect(() => {
        setNow(new Date());
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    if (!now) {
        return (
            <div
                className="rounded-[24px] bg-[#FCFCFA] p-5 w-full h-[188px]"
                style={{
                    border: "1px solid #EFEFEA",
                    boxShadow: "0 2px 14px rgba(15,23,42,0.03)",
                }}
            />
        );
    }

    const seconds = now.getSeconds();
    const minutes = now.getMinutes();
    const hours = now.getHours() % 12;

    const secDeg = seconds * 6;
    const minDeg = minutes * 6 + seconds * 0.1;
    const hourDeg = hours * 30 + minutes * 0.5;

    const digitalTime = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
    });

    const dateLabel = now.toLocaleDateString([], {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    return (
        <div
            className="rounded-[24px] bg-[#FCFCFA] p-5 w-full flex flex-col items-center justify-center"
            style={{
                border: "1px solid #EFEFEA",
                boxShadow: "0 2px 14px rgba(15,23,42,0.03)",
            }}
        >
            <div className="relative w-24 h-24 flex items-center justify-center my-1">
                <span
                    className="absolute bottom-1/2 left-1/2 w-[3px] h-6 rounded-full bg-[#141413] origin-bottom"
                    style={{
                        transform: `translateX(-50%) rotate(${hourDeg}deg)`,
                    }}
                />
                <span
                    className="absolute bottom-1/2 left-1/2 w-[2px] h-9 rounded-full bg-[#4A4A48] origin-bottom"
                    style={{
                        transform: `translateX(-50%) rotate(${minDeg}deg)`,
                    }}
                />
                <span
                    className="absolute bottom-1/2 left-1/2 w-[1.5px] h-10 rounded-full bg-[#3B82F6] origin-bottom"
                    style={{
                        transform: `translateX(-50%) rotate(${secDeg}deg)`,
                    }}
                />
                <span className="relative z-10 w-2 h-2 rounded-full bg-[#141413]" />
            </div>

            <p className="mt-2 text-[22px] font-bold tracking-tight text-[#141413] tabular-nums">
                {digitalTime}
            </p>
            <p className="text-[11.5px] font-medium text-[#7A7A75] mt-0.5">
                {dateLabel}
            </p>
        </div>
    );
}