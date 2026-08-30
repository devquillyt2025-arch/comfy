"use client";

import type { Usage } from "../types";

const IN_COLOR = "#3987e5";
const OUT_COLOR = "#d95926";
const BASELINE_COLOR = "#1E293B";
const AXIS_TEXT_COLOR = "#64748B";

const CHART_WIDTH = 264;
const BAR_AREA_HEIGHT = 64;
const LABEL_AREA_HEIGHT = 14;
const CHART_HEIGHT = BAR_AREA_HEIGHT + LABEL_AREA_HEIGHT;
const MAX_BAR_HEIGHT = 58;
const BAR_WIDTH = 13;
const BAR_GAP = 2;
const BAR_RADIUS = 4;

function compactNumber(n: number): string {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

function barPath(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return "";
  const radius = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + w - radius},${y} Q${x + w},${y} ${x + w},${y + radius} L${x + w},${y + h} Z`;
}

function formatDayLabel(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDate().toString();
}

function formatFullDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

interface UsagePanelProps {
  usage: Usage | null;
}

export default function UsagePanel({ usage }: UsagePanelProps) {
  if (!usage) return null;

  const groupWidth = CHART_WIDTH / usage.daily.length;
  const barsWidth = BAR_WIDTH * 2 + BAR_GAP;
  const maxVal = Math.max(1, ...usage.daily.flatMap((d) => [d.inputTokens, d.outputTokens]));
  const baselineY = BAR_AREA_HEIGHT;

  return (
    <div className="border-b border-[#1E293B] p-3">
      <p className="mb-2 text-xs font-medium text-[#94A3B8]">Usage</p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-md border border-[#1E293B] bg-[#131B2E] px-2.5 py-2">
          <p className="text-[11px] text-[#64748B]">Tokens in</p>
          <p className="text-base font-semibold text-[#F8FAFC]">{compactNumber(usage.totalInputTokens)}</p>
        </div>
        <div className="rounded-md border border-[#1E293B] bg-[#131B2E] px-2.5 py-2">
          <p className="text-[11px] text-[#64748B]">Tokens out</p>
          <p className="text-base font-semibold text-[#F8FAFC]">{compactNumber(usage.totalOutputTokens)}</p>
        </div>
      </div>

      <div className="mb-1.5 flex items-center gap-3 text-[11px] text-[#94A3B8]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: IN_COLOR }} />
          In
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: OUT_COLOR }} />
          Out
        </span>
      </div>

      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="w-full" role="img" aria-label="Daily token usage, last 7 days">
        <line x1={0} y1={baselineY} x2={CHART_WIDTH} y2={baselineY} stroke={BASELINE_COLOR} strokeWidth={1} />
        {usage.daily.map((d, i) => {
          const groupX = i * groupWidth;
          const innerStart = groupX + (groupWidth - barsWidth) / 2;
          const inHeight = d.inputTokens > 0 ? Math.max(2, (d.inputTokens / maxVal) * MAX_BAR_HEIGHT) : 0;
          const outHeight = d.outputTokens > 0 ? Math.max(2, (d.outputTokens / maxVal) * MAX_BAR_HEIGHT) : 0;
          const label = formatDayLabel(d.date);
          const fullDate = formatFullDate(d.date);

          return (
            <g key={d.date}>
              {inHeight > 0 && (
                <path
                  d={barPath(innerStart, baselineY - inHeight, BAR_WIDTH, inHeight, BAR_RADIUS)}
                  fill={IN_COLOR}
                >
                  <title>{`${fullDate} — In: ${d.inputTokens.toLocaleString()}`}</title>
                </path>
              )}
              {outHeight > 0 && (
                <path
                  d={barPath(innerStart + BAR_WIDTH + BAR_GAP, baselineY - outHeight, BAR_WIDTH, outHeight, BAR_RADIUS)}
                  fill={OUT_COLOR}
                >
                  <title>{`${fullDate} — Out: ${d.outputTokens.toLocaleString()}`}</title>
                </path>
              )}
              <text
                x={groupX + groupWidth / 2}
                y={baselineY + LABEL_AREA_HEIGHT - 2}
                textAnchor="middle"
                fontSize={9}
                fill={AXIS_TEXT_COLOR}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
