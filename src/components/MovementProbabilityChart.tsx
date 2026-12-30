"use client";

interface MovementProbabilityChartProps {
  data: { amount: number; probability: number }[];
}

function formatProbability(probability: number): string {
  const percent = probability * 100;
  if (percent <= 0) return "0%";
  if (percent >= 1) return `${percent.toFixed(1)}%`;
  if (percent >= 0.01) return `${percent.toFixed(2)}%`;
  return `${percent.toPrecision(2)}%`;
}

export function MovementProbabilityChart({
  data,
}: MovementProbabilityChartProps) {
  if (data.length === 0) {
    return (
      <p className="rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-4 text-center text-xs text-stone-600">
        No movement steps are configured.
      </p>
    );
  }

  const width = 640;
  const height = 270;
  const padLeft = 66;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 54;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const minAmount = data[0].amount;
  const maxAmount = data[data.length - 1].amount;
  const yMax = 0.5;
  const probabilityTicks = [
    0,
    yMax / 4,
    yMax / 2,
    (yMax * 3) / 4,
    yMax,
  ];
  const xForAmount = (amount: number) =>
    maxAmount === minAmount
      ? padLeft
      : padLeft +
        ((amount - minAmount) / (maxAmount - minAmount)) * plotWidth;
  const yForProbability = (probability: number) =>
    padTop + (1 - probability / yMax) * plotHeight;
  const points = data.map((item) => ({
    ...item,
    x: xForAmount(item.amount),
    y: yForProbability(item.probability),
  }));
  const linePath = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
    )
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + plotHeight
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : "";
  const labelCount = Math.min(7, data.length);
  const xLabelIndexes = Array.from({ length: labelCount }, (_, index) =>
    Math.round((index * (data.length - 1)) / (labelCount - 1 || 1))
  );

  return (
    <div className="rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label="Probability of each movement size, decreasing as swing size increases"
      >
        {probabilityTicks.map((value) => {
          const y = yForProbability(value);
          return (
            <g key={value}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#1c1917"
                strokeOpacity="0.18"
                strokeDasharray="3 4"
              />
              <line
                x1={padLeft - 5}
                y1={y}
                x2={padLeft}
                y2={y}
                stroke="#1c1917"
                strokeWidth="1.5"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-stone-600 font-mono text-[10px]"
              >
                {formatProbability(value)}
              </text>
            </g>
          );
        })}
        {probabilityTicks.slice(0, -1).map((value, index) => {
          const midpoint = (value + probabilityTicks[index + 1]) / 2;
          const y = yForProbability(midpoint);
          return (
            <line
              key={`minor-y-tick-${midpoint}`}
              x1={padLeft - 3}
              y1={y}
              x2={padLeft}
              y2={y}
              stroke="#1c1917"
              strokeWidth="1"
            />
          );
        })}

        <line
          x1={padLeft}
          y1={padTop + plotHeight}
          x2={width - padRight}
          y2={padTop + plotHeight}
          stroke="#1c1917"
          strokeWidth="1.5"
        />
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={padTop + plotHeight}
          stroke="#1c1917"
          strokeWidth="1.5"
        />

        {areaPath && (
          <path d={areaPath} fill="#1973b8" fillOpacity="0.12" />
        )}
        <path
          d={linePath}
          fill="none"
          stroke="#1973b8"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <line
            key={`tick-${point.amount}`}
            x1={point.x}
            y1={padTop + plotHeight}
            x2={point.x}
            y2={padTop + plotHeight + 6}
            stroke="#1c1917"
            strokeWidth="1.5"
          >
            <title>
              ±{point.amount} pts: {formatProbability(point.probability)} chance per roll
            </title>
          </line>
        ))}

        {xLabelIndexes.map((index) => {
          const item = data[index];
          return (
            <text
              key={item.amount}
              x={xForAmount(item.amount)}
              y={padTop + plotHeight + 18}
              textAnchor="middle"
              className="fill-stone-600 font-mono text-[10px]"
            >
              ±{item.amount}
            </text>
          );
        })}

        <text
          x="15"
          y={padTop + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 15 ${padTop + plotHeight / 2})`}
          className="fill-stone-600 font-mono text-[10px] font-bold"
        >
          PROBABILITY PER ROLL
        </text>

        <text
          x={padLeft + plotWidth / 2}
          y={height - 5}
          textAnchor="middle"
          className="fill-stone-600 font-mono text-[10px] font-bold"
        >
          MOVEMENT SIZE (POINTS)
        </text>
      </svg>
    </div>
  );
}
