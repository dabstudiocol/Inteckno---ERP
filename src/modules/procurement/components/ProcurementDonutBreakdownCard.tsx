import React from 'react';
import { formatCOP, formatUSD } from '../../../core/services/trmService';

export interface DonutBreakdownItem {
  key: string;
  codeBadge?: string;
  categoryBadge?: string;
  title: string;
  totalCOP: number;
  countLabel: string;
}

interface Props {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBgClass: string;
  countBadge: string;
  emptyText: string;
  items: DonutBreakdownItem[];
  colors: string[];
  totalCOP: number;
  totalUSD: number;
  trm: number;
  hoveredIdx: number | null;
  setHoveredIdx: (idx: number | null) => void;
  progressFooterLabel?: (item: DonutBreakdownItem & { percent: number }) => string;
}

export const ProcurementDonutBreakdownCard: React.FC<Props> = ({
  title,
  subtitle,
  icon,
  iconBgClass,
  countBadge,
  emptyText,
  items,
  colors,
  totalCOP,
  totalUSD,
  trm,
  hoveredIdx,
  setHoveredIdx,
  progressFooterLabel,
}) => {
  const total = totalCOP || 1;
  let cumulativePercent = 0;
  const slices = items.map((item, idx) => {
    const percent = (item.totalCOP / total) * 100;
    const startPct = cumulativePercent;
    cumulativePercent += percent;
    return {
      ...item,
      percent,
      startPct,
      endPct: cumulativePercent,
      color: colors[idx % colors.length],
    };
  });

  const getCoordinatesForPercent = (p: number, radius: number) => {
    const angle = (p / 100) * 2 * Math.PI - Math.PI / 2;
    return { x: 120 + radius * Math.cos(angle), y: 120 + radius * Math.sin(angle) };
  };

  const activeItem = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBgClass}`}>
            {icon}
          </div>
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">{title}</h4>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full shrink-0">
          {countBadge}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center text-slate-400 text-xs">{emptyText}</div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-slate-50/70 to-white border border-slate-200/80 flex flex-col items-center justify-center">
            <div className="relative w-48 h-48 sm:w-52 sm:h-52 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 240 240" className="w-full h-full transform -rotate-90 select-none">
                {slices.map((slice, i) => {
                  if (slice.percent <= 0) return null;
                  const isHovered = hoveredIdx === i;
                  const isDimmed = hoveredIdx !== null && !isHovered;

                  if (slice.percent >= 99.9) {
                    return (
                      <circle
                        key={i}
                        cx="120"
                        cy="120"
                        r="84"
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 28 : 22}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      />
                    );
                  }

                  const gap = slices.length > 1 ? 0.35 : 0;
                  const safeStart = Math.min(slice.startPct + gap, slice.endPct);
                  const safeEnd = Math.max(slice.endPct - gap, safeStart);
                  const start = getCoordinatesForPercent(safeStart, 84);
                  const end = getCoordinatesForPercent(safeEnd, 84);
                  const largeArcFlag = slice.percent > 50 ? 1 : 0;
                  const pathData = `M ${start.x} ${start.y} A 84 84 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;

                  return (
                    <path
                      key={i}
                      d={pathData}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={isHovered ? 28 : 22}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(i)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <title>{`${slice.title}: ${slice.percent.toFixed(1)}% (${formatCOP(slice.totalCOP)})`}</title>
                    </path>
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                {activeItem ? (
                  <div className="space-y-0.5 animate-in fade-in duration-150">
                    <span className="text-2xl font-black font-mono tracking-tight block" style={{ color: activeItem.color }}>
                      {activeItem.percent.toFixed(1)}%
                    </span>
                    <span className="text-xs font-bold text-slate-900 font-mono block leading-tight">
                      {formatCOP(activeItem.totalCOP)}
                    </span>
                    <span className="text-[10px] font-bold text-slate-600 block truncate max-w-[125px] mt-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
                      {activeItem.codeBadge || activeItem.title}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-0.5 animate-in fade-in duration-150">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Total Período
                    </span>
                    <span className="text-sm sm:text-base font-black text-slate-900 font-mono tracking-tight block leading-tight">
                      {formatCOP(totalCOP)}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 font-mono block">
                      {formatUSD(totalUSD)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {slices.map((item, idx) => {
              const isHovered = hoveredIdx === idx;
              const isDimmed = hoveredIdx !== null && !isHovered;
              return (
                <div
                  key={item.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isHovered
                      ? 'bg-white border-slate-300 shadow-md ring-2 ring-sky-100 scale-[1.01]'
                      : 'bg-slate-50/80 border-slate-200/80 hover:bg-white hover:border-slate-300'
                  } ${isDimmed ? 'opacity-50' : 'opacity-100'}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        {item.codeBadge && (
                          <span className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {item.codeBadge}
                          </span>
                        )}
                        {item.categoryBadge && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/70 text-slate-600">
                            {item.categoryBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-slate-900 leading-snug">{item.title}</div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs sm:text-sm font-black font-mono text-slate-900">{formatCOP(item.totalCOP)}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {formatUSD(Number((item.totalCOP / trm).toFixed(2)))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="w-full bg-slate-200/80 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(4, item.percent)}%`, backgroundColor: item.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{item.countLabel}</span>
                      <span className="font-bold text-slate-700">
                        {progressFooterLabel ? progressFooterLabel(item) : `${item.percent.toFixed(1)}% del total`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
