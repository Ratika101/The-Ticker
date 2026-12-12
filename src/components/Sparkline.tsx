"use client";

import React from "react";

interface SparklineProps {
  data: { tick: number; price: number; label: string }[];
  color: string;
  parValue?: number;
  splitThreshold?: number;
  height?: number;
  showAxes?: boolean;
}

export function Sparkline({
  data,
  color,
  parValue = 100,
  splitThreshold = 200,
  height = 44,
  showAxes = false,
}: SparklineProps) {
  const width = showAxes ? 420 : 140;
  const padX = showAxes ? 34 : 4;
  const padY = showAxes ? 14 : 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points =
    data.length > 0 ? data : [{ tick: 0, price: parValue, label: "Open" }];

  const yForPrice = (p: number) => {
    const clamped = Math.max(0, Math.min(splitThreshold, p));
    const ratio = clamped / splitThreshold;
    return padY + innerH - ratio * innerH;
  };

  const xForIndex = (i: number) => {
    if (points.length === 1) return padX + innerW;
    return padX + (i / (points.length - 1)) * innerW;
  };

  const pathD = points
    .map(
      (pt, i) =>
        `${i === 0 ? "M" : "L"} ${xForIndex(i).toFixed(1)} ${yForPrice(pt.price).toFixed(1)}`
    )
    .join(" ");

  const areaD =
    points.length > 1
      ? `${pathD} L ${xForIndex(points.length - 1).toFixed(1)} ${(padY + innerH).toFixed(1)} L ${xForIndex(0).toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : "";

  const parY = yForPrice(parValue);
  const lastPt = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
    >
      <defs>
        <linearGradient
          id={`grad-${color.replace("#", "")}-${showAxes ? "lg" : "sm"}`}
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {showAxes && (
        <>
          <line
            x1={padX}
            y1={yForPrice(splitThreshold)}
            x2={width - padX}
            y2={yForPrice(splitThreshold)}
            stroke="#1973b8"
            strokeOpacity="0.5"
            strokeDasharray="3 3"
          />
          <text
            x={padX - 6}
            y={yForPrice(splitThreshold) + 3}
            textAnchor="end"
            className="fill-[#1973b8] text-[9px] font-mono font-bold"
          >
            {splitThreshold}
          </text>
        </>
      )}

      <line
        x1={padX}
        y1={parY}
        x2={width - padX}
        y2={parY}
        stroke="#57534e"
        strokeOpacity={showAxes ? "0.7" : "0.45"}
        strokeDasharray="3 3"
      />
      {showAxes && (
        <text
          x={padX - 6}
          y={parY + 3}
          textAnchor="end"
          className="fill-stone-600 text-[9px] font-mono font-bold"
        >
          {parValue}
        </text>
      )}

      {showAxes && (
        <>
          <line
            x1={padX}
            y1={yForPrice(0)}
            x2={width - padX}
            y2={yForPrice(0)}
            stroke="#be123c"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
          />
          <text
            x={padX - 6}
            y={yForPrice(0) + 3}
            textAnchor="end"
            className="fill-rose-700 text-[9px] font-mono font-bold"
          >
            0
          </text>
        </>
      )}

      {areaD && (
        <path
          d={areaD}
          fill={`url(#grad-${color.replace("#", "")}-${showAxes ? "lg" : "sm"})`}
        />
      )}

      {points.length > 1 && (
        <path
          d={pathD}
          fill="none"
          stroke="#1c1917"
          strokeWidth={showAxes ? 2.4 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      <circle
        cx={xForIndex(points.length - 1)}
        cy={yForPrice(lastPt.price)}
        r={showAxes ? 4.5 : 3}
        fill={color}
        stroke="#1c1917"
        strokeWidth="1.8"
      />
    </svg>
  );
}
