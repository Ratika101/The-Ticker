"use client";

import React, { useEffect, useState } from "react";
import { SpecialEvent } from "@/lib/types";

export interface SparklinePoint {
  tick: number;
  price: number;
  label: string;
  special?: SpecialEvent;
  breakBefore?: boolean;
}

interface SparklineProps {
  data: SparklinePoint[];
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
  const [activeEventKey, setActiveEventKey] = useState<string | null>(null);
  useEffect(() => {
    if (activeEventKey === null) return;

    const dismissOnOutsidePointer = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-event-marker]")
      ) {
        setActiveEventKey(null);
      }
    };

    document.addEventListener("pointerdown", dismissOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", dismissOnOutsidePointer);
  }, [activeEventKey]);

  const width = showAxes ? 420 : 140;
  const padX = showAxes ? 34 : 4;
  const padY = showAxes ? 16 : 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points: SparklinePoint[] =
    data.length > 0 ? data : [{ tick: 0, price: parValue, label: "Open" }];

  const yForPrice = (p: number) => {
    const clamped = Math.max(0, Math.min(splitThreshold, p));
    const ratio = clamped / splitThreshold;
    return padY + innerH - ratio * innerH;
  };

  const xForTick = (tick: number) => {
    const firstTick = points[0].tick;
    const lastTick = points[points.length - 1].tick;
    if (firstTick === lastTick) return padX + innerW;
    return (
      padX +
      ((tick - firstTick) / (lastTick - firstTick)) * innerW
    );
  };

  const xForIndex = (i: number) => xForTick(points[i].tick);
  const segments: SparklinePoint[][] = [];
  for (const point of points) {
    if (!segments.length || point.breakBefore) segments.push([point]);
    else segments[segments.length - 1].push(point);
  }

  const pathForSegment = (segment: SparklinePoint[]) =>
    segment
      .map(
        (pt, i) =>
          `${i === 0 ? "M" : "L"} ${xForTick(pt.tick).toFixed(1)} ${yForPrice(pt.price).toFixed(1)}`
      )
      .join(" ");
  const pathD = segments.map(pathForSegment).join(" ");

  const areaD =
    segments
      .filter((segment) => segment.length > 1)
      .map((segment) => {
        const segmentPath = pathForSegment(segment);
        const firstX = xForTick(segment[0].tick).toFixed(1);
        const lastX = xForTick(segment[segment.length - 1].tick).toFixed(1);
        const baseline = (padY + innerH).toFixed(1);
        return `${segmentPath} L ${lastX} ${baseline} L ${firstX} ${baseline} Z`;
      })
      .join(" ");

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

      {points.map((pt, i) => {
        const previousPoint = points[i - 1];
        if (!pt.breakBefore || !previousPoint) return null;

        return (
          <line
            key={`gap-${pt.tick}-${i}`}
            x1={xForIndex(i - 1)}
            y1={yForPrice(previousPoint.price)}
            x2={xForIndex(i)}
            y2={yForPrice(pt.price)}
            stroke="#1c1917"
            strokeWidth={showAxes ? 2.4 : 1.8}
            strokeLinecap="round"
          />
        );
      })}

      {/* Keep the current price dot below event markers and their popups. */}
      <circle
        cx={xForIndex(points.length - 1)}
        cy={yForPrice(lastPt.price)}
        r={showAxes ? 4.5 : 3}
        fill={color}
        stroke="#1c1917"
        strokeWidth="1.8"
      />

      {/* Split & Crash Event Markers */}
      {points.map((pt, i) => {
        if (!pt.special || pt.special === "NONE") return null;
        const cx = xForIndex(i);
        const cy = yForPrice(pt.price);
        const isSplit = pt.special === "SPLIT";
        const eventKey = `${pt.tick}-${i}`;
        const eventDescription = isSplit
          ? `Bell #${pt.tick} (${pt.label}): 2:1 split. Shares doubled; price reset to ${parValue}.`
          : `Bell #${pt.tick} (${pt.label}): off-market crash. Holdings wiped; price reset to ${parValue}.`;
        const tooltipX = Math.max(2, Math.min(width - 282, cx - 140));
        const tooltipY = cy < height / 2 ? cy + 20 : cy - 68;

        return (
          <g
            key={`evt-${pt.tick}-${i}`}
            data-event-marker
            role="button"
            tabIndex={0}
            aria-label={eventDescription}
            aria-expanded={activeEventKey === eventKey}
            className="cursor-pointer outline-none focus:outline-none"
            style={{ outline: "none" }}
            onClick={() =>
              setActiveEventKey((current) =>
                current === eventKey ? null : eventKey
              )
            }
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setActiveEventKey((current) =>
                  current === eventKey ? null : eventKey
                );
              }
            }}
          >
            <title>{eventDescription}</title>

            {/* Vertical guide ray toward 200 (Split) or 0 (Crash) */}
            {showAxes && (
              <line
                x1={cx}
                y1={cy}
                x2={cx}
                y2={isSplit ? yForPrice(splitThreshold) : yForPrice(0)}
                stroke={isSplit ? "#1973b8" : "#be123c"}
                strokeWidth="1.5"
                strokeDasharray="2 2"
                strokeOpacity="0.85"
              />
            )}

            {/* Marker badge on the price line */}
            <circle
              cx={cx}
              cy={cy}
              r={showAxes ? 9 : 5}
              fill={isSplit ? "#1973b8" : "#be123c"}
            />
            {showAxes && (
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                className="fill-[#fbf6ea] text-[10px] font-mono font-black select-none"
              >
                {isSplit ? "S" : "✕"}
              </text>
            )}
            {activeEventKey === eventKey && (
              <g pointerEvents="none">
                <rect
                  x={tooltipX}
                  y={tooltipY}
                  width="280"
                  height="60"
                  rx="4"
                  fill="#1c1917"
                />
                <text
                  x={tooltipX + 6}
                  y={tooltipY + 17}
                  className="fill-[#fbf6ea] font-mono text-[12px] font-bold"
                >
                  {isSplit ? "2:1 SPLIT" : "OFF-MARKET CRASH"}
                  <tspan x={tooltipX + 6} dy="17" className="font-normal">
                    {isSplit ? "Shares doubled" : "Holdings wiped"}
                  </tspan>
                  <tspan x={tooltipX + 6} dy="16" className="font-normal">
                    {`Price reset to ${parValue}.`}
                  </tspan>
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
