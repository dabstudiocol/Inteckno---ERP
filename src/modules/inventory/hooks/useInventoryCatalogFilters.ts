import React, { useState } from 'react';
import { Product } from '../../../types';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';

/** Estado y lógica de filtrado/paginación del catálogo unificado de inventario. */
export function useInventoryCatalogFilters(products: Product[]) {
  // Filtros del Inventario Unificado
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [filterStockStatus, setFilterStockStatus] = useState<'all' | 'optimal' | 'low' | 'out'>('all');
  const [filterCalibration, setFilterCalibration] = useState<'all' | 'warning_2m' | 'critical_1m' | 'valid' | 'none'>('all');
  const [filterLocation, setFilterLocation] = useState<string>('all');
  const [filterCritical, setFilterCritical] = useState<boolean>(false);

  // Filtros Avanzados Estilo Excel en Cabecera de Columnas
  const [activeFilterCol, setActiveFilterCol] = useState<string | null>(null);
  const [colSearchQuery, setColSearchQuery] = useState('');
  const [colFilters, setColFilters] = useState<Record<string, string[]>>({});
  const [colSort, setColSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  // --------------------------------------------------------------------------
  // MANEJADORES DEL INVENTARIO UNIFICADO (PAGINACIÓN Y RENDIMIENTO ALTO)
  // --------------------------------------------------------------------------
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cat = selectedCategory.toLowerCase();

    let list = products.filter((p) => {
      // 1. Búsqueda por texto (código, nombre, notas, ubicación, estante)
      const matchesSearch =
        !q ||
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.observations && p.observations.toLowerCase().includes(q)) ||
        p.locationName.toLowerCase().includes(q) ||
        p.shelf.toLowerCase().includes(q);

      // 2. Filtro por categoría
      const matchesCategory =
        cat === 'todos' || p.category.toLowerCase() === cat;

      // 3. Filtro por nivel de stock
      let matchesStock = true;
      if (filterStockStatus === 'optimal') {
        matchesStock = p.availableStock > p.minStock;
      } else if (filterStockStatus === 'low') {
        matchesStock = p.availableStock > 0 && p.availableStock <= p.minStock;
      } else if (filterStockStatus === 'out') {
        matchesStock = p.availableStock <= 0;
      }

      // 4. Filtro por calibración / vigencia
      let matchesCalibration = true;
      if (filterCalibration !== 'all') {
        const cal = getCalibrationStatus(p.calibrationInfo);
        if (filterCalibration === 'warning_2m') {
          matchesCalibration = cal.status === 'warning_2m';
        } else if (filterCalibration === 'critical_1m') {
          matchesCalibration = cal.status === 'critical_1m' || cal.status === 'expired';
        } else if (filterCalibration === 'valid') {
          matchesCalibration = cal.status === 'valid';
        } else if (filterCalibration === 'none') {
          matchesCalibration = !cal.hasCalibration;
        }
      }

      // 5. Filtro por ubicación
      const matchesLocation =
        filterLocation === 'all' || p.locationName === filterLocation;

      // 6. Filtro por repuesto crítico STC
      const matchesCritical = !filterCritical || Boolean(p.isCriticalSpare);

      // 7. Filtros por columnas estilo Excel
      let matchesColFilters = true;
      for (const [col, selectedVals] of Object.entries(colFilters)) {
        if (!selectedVals || selectedVals.length === 0) continue;
        let itemVal = '';
        if (col === 'sku') itemVal = p.sku;
        else if (col === 'name') itemVal = p.name;
        else if (col === 'category') itemVal = p.category;
        else if (col === 'unit') itemVal = p.unit;
        else if (col === 'locationName') {
          itemVal = p.shelf && !p.shelf.toLowerCase().includes('bodega central')
            ? p.shelf
            : (p.locationName && !p.locationName.toLowerCase().includes('bodega central')
                ? p.locationName
                : (p.shelf || p.locationName || 'Sin ubicación'));
        }
        else if (col === 'availableStock') itemVal = String(p.availableStock);
        else if (col === 'minStock') itemVal = String(p.minStock);

        if (!selectedVals.includes(itemVal)) {
          matchesColFilters = false;
          break;
        }
      }

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStock &&
        matchesCalibration &&
        matchesLocation &&
        matchesCritical &&
        matchesColFilters
      );
    });

    // Ordenamiento por columna estilo Excel
    if (colSort) {
      list = [...list].sort((a, b) => {
        let valA: any = (a as any)[colSort.col] ?? '';
        let valB: any = (b as any)[colSort.col] ?? '';
        if (typeof valA === 'string') {
          return colSort.dir === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }
        return colSort.dir === 'asc' ? valA - valB : valB - valA;
      });
    }

    return list;
  }, [
    products,
    searchQuery,
    selectedCategory,
    filterStockStatus,
    filterCalibration,
    filterLocation,
    filterCritical,
    colFilters,
    colSort,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
  const paginatedProducts = React.useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, currentPage, itemsPerPage]);

  // Si cambia la búsqueda o filtros, reiniciar a página 1
  React.useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedCategory,
    filterStockStatus,
    filterCalibration,
    filterLocation,
    filterCritical,
  ]);

  const categories = [
    'todos',
    'Repuestos y Componentes',
    'Herramientas e Instrumentos',
    'EPP y Alturas',
    'Insumos y Consumibles',
  ];

  const uniqueLocations = React.useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.locationName) set.add(p.locationName);
    });
    return Array.from(set);
  }, [products]);

  const hasActiveFilters = Boolean(
    searchQuery ||
    selectedCategory !== 'todos' ||
    filterStockStatus !== 'all' ||
    filterCalibration !== 'all' ||
    filterLocation !== 'all' ||
    filterCritical
  );

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('todos');
    setFilterStockStatus('all');
    setFilterCalibration('all');
    setFilterLocation('all');
    setFilterCritical(false);
  };

  return {
    searchQuery, setSearchQuery, selectedCategory, setSelectedCategory,
    filterStockStatus, setFilterStockStatus, filterCalibration, setFilterCalibration,
    filterLocation, setFilterLocation, filterCritical, setFilterCritical,
    activeFilterCol, setActiveFilterCol, colSearchQuery, setColSearchQuery,
    colFilters, setColFilters, colSort, setColSort,
    currentPage, setCurrentPage, itemsPerPage, filteredProducts, totalPages,
    paginatedProducts, categories, uniqueLocations, hasActiveFilters, clearAllFilters,
  };
}
