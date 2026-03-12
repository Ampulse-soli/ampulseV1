"use client";

import { useState, useCallback } from 'react';

export type WidgetType = 'kpi' | 'area_chart' | 'bar_chart' | 'pie_chart' | 'table';

export interface AnalyticsBlock {
  id: string;
  label: string;
  section: string;
  source: string;
  type: WidgetType;
  enabled: boolean;
  order: number;
}

export const DEFAULT_BLOCKS: AnalyticsBlock[] = [
  {
    id: 'kpi_section',
    label: 'Indicateurs clés (KPIs)',
    section: 'KPIs',
    source: 'reservations, rooms, maintenance_tasks, operateurs_sociaux',
    type: 'kpi',
    enabled: true,
    order: 0,
  },
  {
    id: 'reservations_timeline',
    label: 'Réservations dans le temps',
    section: 'Réservations',
    source: 'reservations',
    type: 'area_chart',
    enabled: true,
    order: 1,
  },
  {
    id: 'reservations_status',
    label: 'Répartition par statut',
    section: 'Réservations',
    source: 'reservations',
    type: 'pie_chart',
    enabled: true,
    order: 2,
  },
  {
    id: 'recent_reservations',
    label: 'Réservations récentes',
    section: 'Réservations',
    source: 'reservations',
    type: 'table',
    enabled: true,
    order: 3,
  },
  {
    id: 'occupation_rooms',
    label: 'Chambres par établissement',
    section: 'Chambres & Occupation',
    source: 'rooms',
    type: 'bar_chart',
    enabled: true,
    order: 4,
  },
  {
    id: 'occupation_reservations',
    label: 'Réservations par établissement',
    section: 'Chambres & Occupation',
    source: 'reservations',
    type: 'bar_chart',
    enabled: true,
    order: 5,
  },
  {
    id: 'maintenance_status',
    label: 'Maintenance par statut',
    section: 'Maintenance',
    source: 'maintenance_tasks',
    type: 'pie_chart',
    enabled: true,
    order: 6,
  },
  {
    id: 'maintenance_priority',
    label: 'Maintenance par priorité',
    section: 'Maintenance',
    source: 'maintenance_tasks',
    type: 'bar_chart',
    enabled: true,
    order: 7,
  },
  {
    id: 'operateurs_chart',
    label: 'Top prescripteurs',
    section: 'Opérateurs sociaux',
    source: 'operateurs_sociaux',
    type: 'bar_chart',
    enabled: true,
    order: 8,
  },
  {
    id: 'operateurs_table',
    label: 'Détail opérateurs',
    section: 'Opérateurs sociaux',
    source: 'operateurs_sociaux',
    type: 'table',
    enabled: true,
    order: 9,
  },
  {
    id: 'compta_kpi',
    label: 'KPIs comptabilité',
    section: 'Comptabilité',
    source: 'factures, paiements',
    type: 'kpi',
    enabled: true,
    order: 10,
  },
  {
    id: 'compta_ca_timeline',
    label: 'Chiffre d\'affaires dans le temps',
    section: 'Comptabilité',
    source: 'factures',
    type: 'area_chart',
    enabled: true,
    order: 11,
  },
  {
    id: 'compta_statut_factures',
    label: 'Factures par statut',
    section: 'Comptabilité',
    source: 'factures',
    type: 'pie_chart',
    enabled: true,
    order: 12,
  },
  {
    id: 'compta_paiements_moyen',
    label: 'Paiements par moyen',
    section: 'Comptabilité',
    source: 'paiements',
    type: 'bar_chart',
    enabled: true,
    order: 13,
  },
  {
    id: 'compta_factures_recentes',
    label: 'Factures récentes',
    section: 'Comptabilité',
    source: 'factures',
    type: 'table',
    enabled: true,
    order: 14,
  },
];

const STORAGE_KEY = 'soliReserve_analyticsConfig_v2';

function loadFromStorage(): AnalyticsBlock[] {
  if (typeof window === 'undefined') return DEFAULT_BLOCKS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BLOCKS;
    const saved: AnalyticsBlock[] = JSON.parse(raw);
    // Merge: preserve saved config, add any new default blocks
    const savedIds = new Set(saved.map(b => b.id));
    const newBlocks = DEFAULT_BLOCKS
      .filter(b => !savedIds.has(b.id))
      .map((b, i) => ({ ...b, order: saved.length + i }));
    return [...saved, ...newBlocks];
  } catch {
    return DEFAULT_BLOCKS;
  }
}

export function useAnalyticsConfig() {
  const [blocks, setBlocks] = useState<AnalyticsBlock[]>(loadFromStorage);

  const saveConfig = useCallback((newBlocks: AnalyticsBlock[]) => {
    const reindexed = [...newBlocks]
      .sort((a, b) => a.order - b.order)
      .map((b, i) => ({ ...b, order: i }));
    setBlocks(reindexed);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reindexed));
  }, []);

  const resetConfig = useCallback(() => {
    setBlocks(DEFAULT_BLOCKS);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const isEnabled = useCallback(
    (id: string): boolean => {
      const block = blocks.find(b => b.id === id);
      return block?.enabled ?? true;
    },
    [blocks]
  );

  const sortedBlocks = [...blocks].sort((a, b) => a.order - b.order);

  return { blocks: sortedBlocks, saveConfig, resetConfig, isEnabled };
}
