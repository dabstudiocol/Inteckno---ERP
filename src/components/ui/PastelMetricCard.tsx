import React from 'react';
import { MoreHorizontal } from 'lucide-react';

export type PastelColor = 'blue' | 'purple' | 'green' | 'amber' | 'volt';

interface PastelMetricCardProps {
  color: PastelColor;
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  badgeText?: string;
  badgePositive?: boolean;
  trendData?: number[];
  onClick?: () => void;
  isHeroVolt?: boolean;
}

const colorStyles: Record<
  PastelColor,
  {
    bg: string;
    text: string;
    labelColor: string;
    subColor: string;
    iconBox: string;
    badgeBg: string;
    badgeText: string;
    chartFill: string;
    chartStroke: string;
  }
> = {
  volt: {
    bg: 'bg-[#D9822B] text-white border-none',
    text: 'text-white',
    labelColor: 'text-[#FEF3C7]',
    subColor: 'text-[#FDE68A]',
    iconBox: 'bg-[#181A1F] text-[#D9822B]',
    badgeBg: 'bg-[#181A1F]',
    badgeText: 'text-[#D9822B]',
    chartFill: 'rgba(255, 255, 255, 0.20)',
    chartStroke: '#FFFFFF',
  },
  blue: {
    bg: 'bg-[#262930] text-[#F3F4F6] border-none',
    text: 'text-[#F3F4F6]',
    labelColor: 'text-[#9CA3AF]',
    subColor: 'text-[#6E7480]',
    iconBox: 'bg-[rgba(25,103,158,0.22)] text-[#93C5FD]',
    badgeBg: 'bg-[rgba(25,103,158,0.22)]',
    badgeText: 'text-[#93C5FD]',
    chartFill: 'rgba(25, 103, 158, 0.20)',
    chartStroke: '#19679E',
  },
  purple: {
    bg: 'bg-[#262930] text-[#F3F4F6] border-none',
    text: 'text-[#F3F4F6]',
    labelColor: 'text-[#9CA3AF]',
    subColor: 'text-[#6E7480]',
    iconBox: 'bg-[rgba(139,92,246,0.20)] text-[#C4B5FD]',
    badgeBg: 'bg-[rgba(139,92,246,0.20)]',
    badgeText: 'text-[#C4B5FD]',
    chartFill: 'rgba(139, 92, 246, 0.20)',
    chartStroke: '#8B5CF6',
  },
  green: {
    bg: 'bg-[#262930] text-[#F3F4F6] border-none',
    text: 'text-[#F3F4F6]',
    labelColor: 'text-[#9CA3AF]',
    subColor: 'text-[#6E7480]',
    iconBox: 'bg-[rgba(16,185,129,0.20)] text-[#34D399]',
    badgeBg: 'bg-[rgba(16,185,129,0.20)]',
    badgeText: 'text-[#34D399]',
    chartFill: 'rgba(16, 185, 129, 0.20)',
    chartStroke: '#10B981',
  },
  amber: {
    bg: 'bg-[#262930] text-[#F3F4F6] border-none',
    text: 'text-[#F3F4F6]',
    labelColor: 'text-[#9CA3AF]',
    subColor: 'text-[#6E7480]',
    iconBox: 'bg-[rgba(217,130,43,0.20)] text-[#E59838]',
    badgeBg: 'bg-[rgba(217,130,43,0.20)]',
    badgeText: 'text-[#E59838]',
    chartFill: 'rgba(217, 130, 43, 0.20)',
    chartStroke: '#D9822B',
  },
};

export const PastelMetricCard: React.FC<PastelMetricCardProps> = ({
  color,
  label,
  value,
  subtitle,
  icon,
  badgeText,
  trendData = [40, 48, 45, 52, 50, 60, 58, 65, 70],
  onClick,
  isHeroVolt = false,
}) => {
  const effectiveColor = isHeroVolt ? 'volt' : color;
  const styles = colorStyles[effectiveColor];

  const width = 160;
  const height = 40;
  const effectiveTrend = Array.isArray(trendData) && trendData.length >= 2
    ? trendData
    : [20, 20];

  const max = Math.max(...effectiveTrend);
  const min = Math.min(...effectiveTrend);
  const range = max - min || 1;

  const points = effectiveTrend.map((val, idx) => {
    const x = (idx / (effectiveTrend.length - 1)) * width;
    const y = height - ((val - min) / range) * (height - 8) - 4;
    return `${x},${y}`;
  });

  const pathD = effectiveTrend.length >= 2 && trendData && trendData.length >= 2
    ? `M 0,${height} L ${points.join(' L ')} L ${width},${height} Z`
    : `M 0,${height / 2} L ${width},${height / 2}`;
  const lineD = effectiveTrend.length >= 2 && trendData && trendData.length >= 2
    ? `M ${points.join(' L ')}`
    : `M 0,${height / 2} L ${width},${height / 2}`;

  return (
    <div
      onClick={onClick}
      className={`relative p-4 sm:p-5 rounded-3xl ${styles.bg} transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden min-h-[126px] sm:min-h-[140px] hover:-translate-y-0.5`}
    >
      {/* Encabezado */}
      <div className="flex items-center justify-between mb-1">
        <span className={`text-[10.5px] sm:text-xs font-black uppercase tracking-wider ${styles.labelColor}`}>
          {label}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onClick) onClick();
          }}
          className={`${styles.labelColor} opacity-75 hover:opacity-100 transition-opacity p-1 rounded-xl bg-[#31353F] cursor-pointer`}
          title="Ver detalle"
        >
          <MoreHorizontal size={15} />
        </button>
      </div>

      {/* Cifra Grande */}
      <div className="my-1">
        <div className={`text-xl sm:text-3xl font-black tracking-tight ${styles.text}`}>
          {value}
        </div>
        {subtitle && (
          <p className={`text-[11px] sm:text-xs ${styles.subColor} font-bold truncate mt-0.5`}>
            {subtitle}
          </p>
        )}
      </div>

      {/* Pie con icono simétrico y micrográfica */}
      <div className="relative mt-2 flex items-end justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-2xl ${styles.iconBox} flex items-center justify-center shrink-0 [&_svg]:!text-white`}>
            {icon}
          </div>
          {badgeText && (
            <span
              className={`text-[10px] sm:text-[11px] font-black px-2.5 py-1 rounded-full ${styles.badgeBg} ${styles.badgeText} truncate max-w-[95px] sm:max-w-none`}
            >
              {badgeText}
            </span>
          )}
        </div>

        {/* Micrográfica fluida */}
        <div className="w-16 sm:w-20 h-7 sm:h-8 opacity-85 shrink-0">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <path d={pathD} fill={styles.chartFill} />
            <path d={lineD} fill="none" stroke={styles.chartStroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
};
