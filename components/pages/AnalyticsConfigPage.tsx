"use client";

import { useState } from 'react';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import {
  ArrowLeft, Settings2, RotateCcw, Save,
  GripVertical, ChevronUp, ChevronDown, Eye, EyeOff,
  BarChart3, PieChart, TrendingUp, Table2, Layers,
} from 'lucide-react';
import {
  useAnalyticsConfig,
  DEFAULT_BLOCKS,
  type AnalyticsBlock,
  type WidgetType,
} from '@/hooks/useAnalyticsConfig';

const WIDGET_ICONS: Record<WidgetType, React.ElementType> = {
  kpi: Layers,
  area_chart: TrendingUp,
  bar_chart: BarChart3,
  pie_chart: PieChart,
  table: Table2,
};

const WIDGET_LABELS: Record<WidgetType, string> = {
  kpi: 'KPI',
  area_chart: 'Courbe',
  bar_chart: 'Barres',
  pie_chart: 'Camembert',
  table: 'Tableau',
};

const SOURCE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  reservations:      { bg: 'bg-blue-100',   text: 'text-blue-700',   label: 'Réservations' },
  rooms:             { bg: 'bg-green-100',  text: 'text-green-700',  label: 'Chambres' },
  maintenance_tasks: { bg: 'bg-amber-100',  text: 'text-amber-700',  label: 'Maintenance' },
  operateurs_sociaux:{ bg: 'bg-purple-100', text: 'text-purple-700', label: 'Opérateurs' },
  factures:          { bg: 'bg-teal-100',   text: 'text-teal-700',   label: 'Factures' },
  paiements:         { bg: 'bg-cyan-100',   text: 'text-cyan-700',   label: 'Paiements' },
};

function SourceBadge({ source }: { source: string }) {
  const parts = source.split(',').map(s => s.trim());
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {parts.map(src => {
        const style = SOURCE_COLORS[src] ?? { bg: 'bg-gray-100', text: 'text-gray-600', label: src };
        return (
          <span key={src} className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${style.bg} ${style.text}`}>
            {style.label}
          </span>
        );
      })}
    </div>
  );
}

interface AnalyticsConfigPageProps {
  onBack: () => void;
}

export default function AnalyticsConfigPage({ onBack }: AnalyticsConfigPageProps) {
  const { blocks: savedBlocks, saveConfig, resetConfig } = useAnalyticsConfig();
  const [localBlocks, setLocalBlocks] = useState<AnalyticsBlock[]>(savedBlocks);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saved'>('idle');

  const sections = Array.from(new Set(DEFAULT_BLOCKS.map(b => b.section)));

  const displayBlocks = [...localBlocks]
    .sort((a, b) => a.order - b.order)
    .filter(b => !activeSection || b.section === activeSection);

  const enabledCount = localBlocks.filter(b => b.enabled).length;

  const toggleBlock = (id: string) => {
    setLocalBlocks(prev =>
      prev.map(b => b.id === id ? { ...b, enabled: !b.enabled } : b)
    );
    setSaveState('idle');
  };

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    setLocalBlocks(prev => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex(b => b.id === id);
      if (direction === 'up' && idx === 0) return prev;
      if (direction === 'down' && idx === sorted.length - 1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      const newSorted = sorted.map(b => ({ ...b }));
      const tmpOrder = newSorted[idx].order;
      newSorted[idx].order = newSorted[swapIdx].order;
      newSorted[swapIdx].order = tmpOrder;
      return newSorted;
    });
    setSaveState('idle');
  };

  const handleSave = () => {
    saveConfig(localBlocks);
    setSaveState('saved');
    setTimeout(() => setSaveState('idle'), 2000);
  };

  const handleReset = () => {
    setLocalBlocks(DEFAULT_BLOCKS);
    resetConfig();
    setSaveState('idle');
  };

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-gray-600">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Retour
          </Button>
          <div className="h-5 w-px bg-gray-200" />
          <Settings2 className="h-5 w-5 text-blue-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">Configuration de l'affichage</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {enabledCount} bloc{enabledCount > 1 ? 's' : ''} actif{enabledCount > 1 ? 's' : ''} sur {localBlocks.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-4 w-4 mr-1" />
            Réinitialiser
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            className={
              saveState === 'saved'
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }
          >
            <Save className="h-4 w-4 mr-1" />
            {saveState === 'saved' ? 'Sauvegardé !' : 'Sauvegarder'}
          </Button>
        </div>
      </div>

      <div className="flex gap-6 items-start">
        {/* ── Left sidebar ── */}
        <div className="w-56 flex-shrink-0 space-y-4">
          {/* Section filter */}
          <Card>
            <CardContent className="p-3">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 px-2">
                Sections
              </p>
              <button
                onClick={() => setActiveSection(null)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors mb-1 ${
                  !activeSection
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                Toutes
                <span className="ml-1 text-xs text-gray-400">({localBlocks.length})</span>
              </button>
              {sections.map(section => {
                const total = localBlocks.filter(b => b.section === section).length;
                const active = localBlocks.filter(b => b.section === section && b.enabled).length;
                return (
                  <button
                    key={section}
                    onClick={() => setActiveSection(s => s === section ? null : section)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${
                      activeSection === section
                        ? 'bg-blue-50 text-blue-700 font-medium'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate">{section}</span>
                      <span className={`text-xs ml-1 flex-shrink-0 ${active < total ? 'text-amber-500' : 'text-gray-400'}`}>
                        {active}/{total}
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Sources legend */}
          <Card>
            <CardContent className="p-3">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 px-2">
                Sources
              </p>
              {Object.entries(SOURCE_COLORS).map(([key, val]) => (
                <div key={key} className="flex items-center gap-2 px-2 py-0.5">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${val.bg} ${val.text}`}>
                    {val.label}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* ── Main block list ── */}
        <div className="flex-1">
          {activeSection && (
            <div className="mb-3 flex items-center gap-2 text-sm">
              <span className="text-gray-500">Section :</span>
              <span className="font-semibold text-gray-800">{activeSection}</span>
              <button onClick={() => setActiveSection(null)} className="text-blue-600 hover:underline text-xs">
                Voir tout
              </button>
            </div>
          )}

          {displayBlocks.length === 0 && (
            <div className="text-center py-16 text-gray-400 text-sm">
              Aucun bloc dans cette section
            </div>
          )}

          <div className="space-y-2">
            {displayBlocks.map(block => {
              const Icon = WIDGET_ICONS[block.type];
              const allSorted = [...localBlocks].sort((a, b) => a.order - b.order);
              const globalIdx = allSorted.findIndex(b => b.id === block.id);
              const isFirst = globalIdx === 0;
              const isLast = globalIdx === allSorted.length - 1;

              return (
                <Card
                  key={block.id}
                  className={`transition-opacity ${!block.enabled ? 'opacity-50' : ''}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      {/* Drag handle (visual) */}
                      <GripVertical className="h-4 w-4 text-gray-300 flex-shrink-0 cursor-grab" />

                      {/* Widget type icon */}
                      <div className={`p-2 rounded-lg flex-shrink-0 ${block.enabled ? 'bg-blue-50' : 'bg-gray-50'}`}>
                        <Icon className={`h-4 w-4 ${block.enabled ? 'text-blue-600' : 'text-gray-400'}`} />
                      </div>

                      {/* Block info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-sm font-semibold ${block.enabled ? 'text-gray-900' : 'text-gray-400'}`}>
                            {block.label}
                          </span>
                          <span className="text-xs text-gray-400">·</span>
                          <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                            {WIDGET_LABELS[block.type]}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <SourceBadge source={block.source} />
                          <span className="text-xs text-gray-400">{block.section}</span>
                        </div>
                      </div>

                      {/* Order controls */}
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          onClick={() => moveBlock(block.id, 'up')}
                          disabled={isFirst}
                          className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                          title="Remonter"
                        >
                          <ChevronUp className="h-3.5 w-3.5 text-gray-500" />
                        </button>
                        <button
                          onClick={() => moveBlock(block.id, 'down')}
                          disabled={isLast}
                          className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                          title="Descendre"
                        >
                          <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
                        </button>
                      </div>

                      {/* Toggle */}
                      <button
                        onClick={() => toggleBlock(block.id)}
                        className={`ml-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex-shrink-0 ${
                          block.enabled
                            ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {block.enabled
                          ? <><Eye className="h-3.5 w-3.5" /> Visible</>
                          : <><EyeOff className="h-3.5 w-3.5" /> Masqué</>
                        }
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Save reminder */}
          {saveState === 'idle' && localBlocks.some((b, i) => b.enabled !== savedBlocks[i]?.enabled || b.order !== savedBlocks[i]?.order) && (
            <div className="mt-4 flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
              <span className="text-sm text-amber-700">Modifications non sauvegardées</span>
              <Button size="sm" onClick={handleSave} className="bg-amber-600 hover:bg-amber-700 text-white">
                <Save className="h-3.5 w-3.5 mr-1" />
                Sauvegarder
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
