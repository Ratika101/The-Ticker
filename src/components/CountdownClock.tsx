"use client";

import React, { useEffect, useState, useRef } from "react";
import { GameSettings } from "@/lib/types";
import { Clock } from "lucide-react";

interface CountdownClockProps {
  settings: GameSettings;
  onBellDue: () => void;
}

function getNextBellInfo(settings: GameSettings): {
  label: string;
  timeStr: string;
  secondsRemaining: number;
} {
  const now = new Date();
  const nowSecs =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  const bells = [0, 1, 2]
    .map((idx) => {
      const timeStr = settings.scheduleTimes[idx] || "08:00";
      const [h, m] = timeStr.split(":").map(Number);
      const secs = (h || 0) * 3600 + (m || 0) * 60;
      const label = settings.scheduleLabels[idx] || `Bell ${idx + 1}`;
      return { label, timeStr, secs };
    })
    .sort((a, b) => a.secs - b.secs);

  // Find next bell today
  const upcomingToday = bells.find((b) => b.secs > nowSecs);
  if (upcomingToday) {
    return {
      label: upcomingToday.label,
      timeStr: upcomingToday.timeStr,
      secondsRemaining: upcomingToday.secs - nowSecs,
    };
  }

  // Otherwise first bell tomorrow
  const firstTomorrow = bells[0];
  return {
    label: firstTomorrow.label,
    timeStr: firstTomorrow.timeStr,
    secondsRemaining: 24 * 3600 - nowSecs + firstTomorrow.secs,
  };
}

function formatDuration(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function CountdownClock({ settings, onBellDue }: CountdownClockProps) {
  const [info, setInfo] = useState(() => getNextBellInfo(settings));
  const prevSecsRef = useRef<number>(info.secondsRemaining);

  useEffect(() => {
    const tick = () => {
      const next = getNextBellInfo(settings);
      // If countdown just crossed 0 (jumped up to the next bell), trigger sync!
      if (
        settings.status === "RUNNING" &&
        prevSecsRef.current <= 2 &&
        next.secondsRemaining > 10
      ) {
        onBellDue();
      }
      prevSecsRef.current = next.secondsRemaining;
      setInfo(next);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [settings, onBellDue]);

  if (settings.status !== "RUNNING") {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-800">
        <Clock className="h-3 w-3" /> Clock Paused
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-stone-700">
      <Clock className="h-3 w-3 text-[#1973b8]" />
      <span>
        Next: <strong className="text-[#1c1917]">{info.label}</strong> ({info.timeStr}) in{" "}
        <span className="rounded border border-[#1c1917]/40 bg-[#f5e38c] px-1.5 py-0.5 font-black tabular-nums text-[#1c1917]">
          {formatDuration(info.secondsRemaining)}
        </span>
      </span>
    </span>
  );
}
