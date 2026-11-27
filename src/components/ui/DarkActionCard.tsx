import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface DarkActionCardProps {
  title: string;
  subtitle: string;
  buttonText: string;
  onButtonClick: () => void;
  tag?: string;
}

export const DarkActionCard: React.FC<DarkActionCardProps> = ({
  title,
  subtitle,
  buttonText,
  onButtonClick,
  tag = 'Prioridad de Hoy',
}) => {
  return (
    <div className="relative p-5 sm:p-6 rounded-3xl bg-[#3A3F47] border border-[rgba(209,213,219,0.14)] text-white overflow-hidden flex flex-col justify-between min-h-[180px] sm:min-h-[200px]">
      {/* Patrón wireframe sutil de fondo */}
      <div className="absolute -right-6 -bottom-6 w-40 h-40 opacity-10 pointer-events-none">
        <svg viewBox="0 0 200 200" fill="none" className="w-full h-full stroke-[#DDFF55]">
          <circle cx="100" cy="100" r="80" strokeWidth="1.5" strokeDasharray="4 4" />
          <polygon points="100,20 180,65 180,155 100,200 20,155 20,65" strokeWidth="1.5" />
          <polygon points="100,45 155,77 155,142 100,175 45,142 45,77" strokeWidth="1" />
        </svg>
      </div>

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#23262C] text-[#DDFF55] text-[10px] font-bold tracking-widest uppercase mb-2.5">
          <Sparkles size={12} className="text-[#F59B00]" />
          {tag}
        </div>

        <h3 className="text-base sm:text-xl font-bold text-white tracking-tight leading-snug">
          {title}
        </h3>
        <p className="text-xs font-medium text-[#D1D5DB] mt-1.5 line-clamp-2 leading-relaxed">
          {subtitle}
        </p>
      </div>

      <div className="relative z-10 pt-4">
        <button
          onClick={onButtonClick}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#DDFF55] text-[#23262C] hover:bg-[#ccee44] text-xs font-bold transition-all active:scale-98 cursor-pointer"
        >
          <span>{buttonText}</span>
          <ArrowRight size={14} className="text-[#23262C]" />
        </button>
      </div>
    </div>
  );
};
