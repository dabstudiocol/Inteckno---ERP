import React from 'react';
import { Search, SlidersHorizontal, RefreshCw, Sparkles } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface RadarFiltersBarProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  selectedCountry: string;
  setSelectedCountry: (v: string) => void;
  availableCountries: string[];
  selectedCategory: string;
  setSelectedCategory: (v: string) => void;
  availableCategories: string[];
  showAdvancedFilters: boolean;
  setShowAdvancedFilters: (v: boolean) => void;
  priceRange: string;
  setPriceRange: (v: string) => void;
  deadlineFilter: string;
  setDeadlineFilter: (v: string) => void;
  matchFilter: string;
  setMatchFilter: (v: string) => void;
  sortBy: string;
  setSortBy: (v: string) => void;
  isScanning: boolean;
  onScanWithAi: () => void;
}

export const RadarFiltersBar: React.FC<RadarFiltersBarProps> = ({
  searchQuery,
  setSearchQuery,
  selectedCountry,
  setSelectedCountry,
  availableCountries,
  selectedCategory,
  setSelectedCategory,
  availableCategories,
  showAdvancedFilters,
  setShowAdvancedFilters,
  priceRange,
  setPriceRange,
  deadlineFilter,
  setDeadlineFilter,
  matchFilter,
  setMatchFilter,
  sortBy,
  setSortBy,
  isScanning,
  onScanWithAi,
}) => {
  return (
    <div className="bg-white rounded-xl p-3 sm:p-4 space-y-3">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por repuesto, código, teleférico o entidad..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-slate-50 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#00668F]/20 text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="w-full sm:w-[160px] md:w-[180px]">
            <CreatableSelect
              value={selectedCountry}
              onChange={(val) => setSelectedCountry(val || 'Todos')}
              options={availableCountries}
              placeholder="País..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-2xl text-xs text-slate-700 font-medium border border-slate-200"
            />
          </div>

          <div className="w-full sm:w-[170px] md:w-[200px]">
            <CreatableSelect
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val || 'Todas')}
              options={availableCategories}
              placeholder="Categoría..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-2xl text-xs text-slate-700 font-medium border border-slate-200"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`px-3 py-2 sm:py-1.5 rounded-2xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              showAdvancedFilters || priceRange !== 'todos' || deadlineFilter !== 'todos' || matchFilter !== 'todos'
                ? 'bg-sky-100 text-[#00668F]'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
            }`}
          >
            <SlidersHorizontal size={13} />
            <span>Filtros Avanzados</span>
            {(priceRange !== 'todos' || deadlineFilter !== 'todos' || matchFilter !== 'todos') && (
              <span className="w-2 h-2 rounded-full bg-[#00668F]" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onScanWithAi}
          disabled={isScanning}
          className="w-full lg:w-auto px-4 py-2.5 sm:py-2 bg-[#00668F] hover:bg-[#005073] text-white rounded-2xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={13} className={isScanning ? 'animate-spin' : ''} />
          <span>{isScanning ? 'Rastreando Fuentes Oficiales...' : 'Rastrear Nuevas Oportunidades IA'}</span>
          <Sparkles size={13} className="text-amber-300" />
        </button>
      </div>

      {showAdvancedFilters && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
              Presupuesto Estimado
            </label>
            <CreatableSelect
              value={
                priceRange === 'todos' ? 'Cualquier Presupuesto' :
                priceRange === 'lt100k' ? 'Hasta $100,000 USD' :
                priceRange === '100k-250k' ? '$100,000 - $250,000 USD' :
                priceRange === '250k-500k' ? '$250,000 - $500,000 USD' :
                'Más de $500,000 USD'
              }
              onChange={(val) => {
                if (val === 'Hasta $100,000 USD') setPriceRange('lt100k');
                else if (val === '$100,000 - $250,000 USD') setPriceRange('100k-250k');
                else if (val === '$250,000 - $500,000 USD') setPriceRange('250k-500k');
                else if (val === 'Más de $500,000 USD') setPriceRange('gt500k');
                else setPriceRange('todos');
              }}
              options={[
                'Cualquier Presupuesto',
                'Hasta $100,000 USD',
                '$100,000 - $250,000 USD',
                '$250,000 - $500,000 USD',
                'Más de $500,000 USD',
              ]}
              placeholder="Presupuesto..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-xl text-xs text-slate-700 font-medium"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
              Plazo de Presentación
            </label>
            <CreatableSelect
              value={
                deadlineFilter === 'todos' ? 'Cualquier Fecha' :
                deadlineFilter === 'urgent15' ? 'Cierre Urgente (< 15 días)' :
                deadlineFilter === 'next30' ? 'Próximo Mes (< 30 días)' :
                'Más de 30 días'
              }
              onChange={(val) => {
                if (val === 'Cierre Urgente (< 15 días)') setDeadlineFilter('urgent15');
                else if (val === 'Próximo Mes (< 30 días)') setDeadlineFilter('next30');
                else if (val === 'Más de 30 días') setDeadlineFilter('gt30');
                else setDeadlineFilter('todos');
              }}
              options={[
                'Cualquier Fecha',
                'Cierre Urgente (< 15 días)',
                'Próximo Mes (< 30 días)',
                'Más de 30 días',
              ]}
              placeholder="Plazo de presentación..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-xl text-xs text-slate-700 font-medium"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
              Afinidad con Inteckno
            </label>
            <CreatableSelect
              value={
                matchFilter === 'todos' ? 'Todos los Matches' :
                matchFilter === 'gt90' ? 'Alta Afinidad (≥ 90%)' :
                'Afinidad Fuerte (≥ 80%)'
              }
              onChange={(val) => {
                if (val === 'Alta Afinidad (≥ 90%)') setMatchFilter('gt90');
                else if (val === 'Afinidad Fuerte (≥ 80%)') setMatchFilter('gt80');
                else setMatchFilter('todos');
              }}
              options={[
                'Todos los Matches',
                'Alta Afinidad (≥ 90%)',
                'Afinidad Fuerte (≥ 80%)',
              ]}
              placeholder="Afinidad..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-xl text-xs text-slate-700 font-medium"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
              Ordenar Resultados
            </label>
            <CreatableSelect
              value={
                sortBy === 'match' ? 'Mayor Afinidad (% Match)' :
                sortBy === 'budget_desc' ? 'Mayor Presupuesto ($ USD)' :
                sortBy === 'budget_asc' ? 'Menor Presupuesto ($ USD)' :
                sortBy === 'deadline_asc' ? 'Cierre más Próximo' :
                'Más Recientes Publicados'
              }
              onChange={(val) => {
                if (val === 'Mayor Presupuesto ($ USD)') setSortBy('budget_desc');
                else if (val === 'Menor Presupuesto ($ USD)') setSortBy('budget_asc');
                else if (val === 'Cierre más Próximo') setSortBy('deadline_asc');
                else if (val === 'Más Recientes Publicados') setSortBy('published_desc');
                else setSortBy('match');
              }}
              options={[
                'Mayor Afinidad (% Match)',
                'Mayor Presupuesto ($ USD)',
                'Menor Presupuesto ($ USD)',
                'Cierre más Próximo',
                'Más Recientes Publicados',
              ]}
              placeholder="Ordenar por..."
              allowCustomText={false}
              inputClassName="bg-slate-50 py-1.5 px-3 rounded-xl text-xs text-slate-700 font-medium"
            />
          </div>
        </div>
      )}
    </div>
  );
};
