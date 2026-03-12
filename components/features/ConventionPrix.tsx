'use client';

import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Euro, Calendar, RotateCcw, Save, Calculator } from 'lucide-react';
import { useRoomCategories } from '@/hooks/useSupabase';

interface MonthlyPrice {
  janvier?: number;
  fevrier?: number;
  mars?: number;
  avril?: number;
  mai?: number;
  juin?: number;
  juillet?: number;
  aout?: number;
  septembre?: number;
  octobre?: number;
  novembre?: number;
  decembre?: number;
}

interface CategoryPricing {
  categoryId: string;
  categoryName: string;
  defaultPrice: number;
  monthlyPrices: MonthlyPrice;
  conditions?: string;
}

export interface ConventionPrixRef {
  getPricingData: () => CategoryPricing[];
  validateData: () => boolean;
}

interface ConventionPrixProps {
  onSave?: (pricingData: CategoryPricing[]) => void;
  initialData?: CategoryPricing[];
  disabled?: boolean;
  showSaveButton?: boolean;
}

const MONTHS = [
  { key: 'janvier', label: 'Jan', fullName: 'Janvier' },
  { key: 'fevrier', label: 'Fév', fullName: 'Février' },
  { key: 'mars', label: 'Mar', fullName: 'Mars' },
  { key: 'avril', label: 'Avr', fullName: 'Avril' },
  { key: 'mai', label: 'Mai', fullName: 'Mai' },
  { key: 'juin', label: 'Jun', fullName: 'Juin' },
  { key: 'juillet', label: 'Jul', fullName: 'Juillet' },
  { key: 'aout', label: 'Août', fullName: 'Août' },
  { key: 'septembre', label: 'Sep', fullName: 'Septembre' },
  { key: 'octobre', label: 'Oct', fullName: 'Octobre' },
  { key: 'novembre', label: 'Nov', fullName: 'Novembre' },
  { key: 'decembre', label: 'Déc', fullName: 'Décembre' }
] as const;

const ConventionPrix = forwardRef<ConventionPrixRef, ConventionPrixProps>(
  ({ onSave, initialData, disabled = false, showSaveButton = true }, ref) => {
    const { categories: roomCategories, loading: categoriesLoading } = useRoomCategories();
    const [pricingData, setPricingData] = useState<CategoryPricing[]>([]);

  // Initialize pricing data when room categories are loaded
  useEffect(() => {
    console.log('[ConventionPrix] useEffect triggered');
    console.log('[ConventionPrix] roomCategories:', roomCategories);
    console.log('[ConventionPrix] initialData:', initialData);
    
    if (roomCategories && roomCategories.length > 0) {
      if (initialData && initialData.length > 0) {
        console.log('[ConventionPrix] Setting pricing data from initialData:', initialData);
        setPricingData(initialData);
      } else {
        console.log('[ConventionPrix] No initialData, using default values');
        // Initialize with default values based on room categories
        const initialPricing: CategoryPricing[] = roomCategories.map(category => ({
          categoryId: category.id.toString(),
          categoryName: category.name,
          defaultPrice: 45, // Default base price
          monthlyPrices: {},
          conditions: ''
        }));
        setPricingData(initialPricing);
      }
    }
  }, [roomCategories, initialData]);

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    getPricingData: () => {
      // Clean the data before returning
      return pricingData.map(item => ({
        ...item,
        monthlyPrices: cleanMonthlyPrices(item.monthlyPrices),
        defaultPrice: item.defaultPrice || 0
      }));
    },
    validateData: () => {
      // Check if at least one category has a valid default price
      return pricingData.some(item => item.defaultPrice && item.defaultPrice > 0);
    }
  }), [pricingData]);

  const updateDefaultPrice = (categoryId: string, price: number) => {
    setPricingData(prev => prev.map(item => 
      item.categoryId === categoryId 
        ? { ...item, defaultPrice: price }
        : item
    ));
  };

  const updateMonthlyPrice = (categoryId: string, month: string, price: number) => {
    setPricingData(prev => prev.map(item => 
      item.categoryId === categoryId 
        ? { 
            ...item, 
            monthlyPrices: {
              ...item.monthlyPrices,
              [month]: price > 0 ? price : undefined
            }
          }
        : item
    ));
  };

  const applyDefaultToAllMonths = (categoryId: string) => {
    const categoryData = pricingData.find(item => item.categoryId === categoryId);
    if (!categoryData) return;

    const monthlyPrices: MonthlyPrice = {};
    MONTHS.forEach(({ key }) => {
      monthlyPrices[key as keyof MonthlyPrice] = categoryData.defaultPrice;
    });

    setPricingData(prev => prev.map(item => 
      item.categoryId === categoryId 
        ? { ...item, monthlyPrices }
        : item
    ));
  };

  const clearAllPrices = (categoryId: string) => {
    setPricingData(prev => prev.map(item => 
      item.categoryId === categoryId 
        ? { ...item, monthlyPrices: {} }
        : item
    ));
  };

  const cleanMonthlyPrices = (monthlyPrices: MonthlyPrice): MonthlyPrice => {
    const cleaned: MonthlyPrice = {};
    Object.entries(monthlyPrices).forEach(([month, price]) => {
      if (price !== undefined && price > 0) {
        cleaned[month as keyof MonthlyPrice] = price;
      }
    });
    return cleaned;
  };

  const handleSave = () => {
    // Clean the data before saving - remove undefined values
    const cleanedPricingData = pricingData.map(item => ({
      ...item,
      monthlyPrices: cleanMonthlyPrices(item.monthlyPrices),
      defaultPrice: item.defaultPrice || 0
    }));
    onSave?.(cleanedPricingData);
  };

  if (categoriesLoading) {
    return (
      <div className="flex items-center gap-2 py-3 text-sm text-gray-500">
        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
        Chargement des catégories...
      </div>
    );
  }

  if (!roomCategories || roomCategories.length === 0) {
    return (
      <div className="flex items-center gap-2 py-3 text-sm text-gray-500">
        <Calculator className="h-4 w-4 text-gray-400" />
        Aucune catégorie de chambre configurée.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
          <Euro className="h-4 w-4 text-green-600" />
          Convention de prix mensuelle
        </span>
        {onSave && showSaveButton && (
          <Button onClick={handleSave} disabled={disabled} size="sm" className="flex items-center gap-1.5 h-7 text-xs">
            <Save className="h-3 w-3" />
            Sauvegarder
          </Button>
        )}
      </div>

      {pricingData.map((categoryData) => (
        <Card key={categoryData.categoryId} className="overflow-hidden">
          <div className="px-3 py-2 space-y-2">
            {/* Category title + default price inline */}
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-blue-700 w-32 shrink-0">
                {categoryData.categoryName}
              </span>
              <div className="flex items-center gap-1.5 flex-1">
                <span className="text-xs text-gray-500 whitespace-nowrap">Défaut&nbsp;(€)</span>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={categoryData.defaultPrice || ''}
                  onChange={(e) => updateDefaultPrice(categoryData.categoryId, parseFloat(e.target.value) || 0)}
                  placeholder="0"
                  disabled={disabled}
                  className="h-7 w-20 px-2 text-xs text-center"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => applyDefaultToAllMonths(categoryData.categoryId)}
                  disabled={disabled}
                  className="h-7 px-2 text-xs"
                  title="Appliquer à tous les mois"
                >
                  <Calendar className="h-3 w-3" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => clearAllPrices(categoryData.categoryId)}
                  disabled={disabled}
                  className="h-7 px-2 text-xs"
                  title="Vider tous les mois"
                >
                  <RotateCcw className="h-3 w-3" />
                </Button>
              </div>
            </div>

            {/* Monthly Pricing Grid — compact 12 cols */}
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
              {MONTHS.map(({ key, label, fullName }) => {
                const hasValue = !!categoryData.monthlyPrices[key as keyof MonthlyPrice];
                return (
                  <div key={key} className="flex flex-col items-center gap-0.5">
                    <span
                      className={`text-[10px] font-medium leading-none ${hasValue ? 'text-blue-600' : 'text-gray-400'}`}
                      title={fullName}
                    >
                      {label}
                    </span>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={categoryData.monthlyPrices[key as keyof MonthlyPrice] || ''}
                      onChange={(e) => updateMonthlyPrice(
                        categoryData.categoryId,
                        key,
                        parseFloat(e.target.value) || 0
                      )}
                      placeholder="—"
                      disabled={disabled}
                      className="h-7 px-1 text-xs text-center w-full"
                    />
                  </div>
                );
              })}
            </div>

            {/* Résumé compact */}
            <div className="bg-blue-50 rounded px-2 py-1">
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-x-1">
                {MONTHS.map(({ key, label }) => {
                  const price = categoryData.monthlyPrices[key as keyof MonthlyPrice];
                  const display = price ?? categoryData.defaultPrice ?? 0;
                  const isCustom = !!price;
                  return (
                    <div key={key} className="flex flex-col items-center leading-tight">
                      <span className="text-[9px] text-blue-400 font-medium">{label}</span>
                      <span className={`text-[10px] font-semibold ${isCustom ? 'text-blue-700' : 'text-blue-400'}`}>
                        {display}€
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
});

ConventionPrix.displayName = 'ConventionPrix';

export default ConventionPrix;