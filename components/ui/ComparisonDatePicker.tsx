"use client";

import { useState, useRef, useEffect } from 'react';
import { Button } from './button';
import { GitCompare, ChevronLeft, ChevronRight, Check, Clock } from 'lucide-react';

type CompareType = 'previous_period' | 'previous_year';
type CompareOption = 'none' | 'previous_month' | 'previous_year';

interface ComparisonDatePickerProps {
  compareEnabled: boolean;
  compareType: CompareType;
  onApply: (enabled: boolean, type: CompareType) => void;
}

const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const DAY_NAMES = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const OPTIONS: { id: CompareOption; label: string }[] = [
  { id: 'none', label: 'Pas de comparaison' },
  { id: 'previous_month', label: 'Mois précédent' },
  { id: 'previous_year', label: 'Année précédente' },
];

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

interface MonthGridProps {
  year: number;
  month: number;
  startDate: Date | null;
  endDate: Date | null;
  onSelectDate: (d: Date) => void;
}

function MonthGrid({ year, month, startDate, endDate, onSelectDate }: MonthGridProps) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const isStart = (d: number) =>
    !!startDate &&
    startDate.getFullYear() === year &&
    startDate.getMonth() === month &&
    startDate.getDate() === d;

  const isEnd = (d: number) =>
    !!endDate &&
    endDate.getFullYear() === year &&
    endDate.getMonth() === month &&
    endDate.getDate() === d;

  const isInRange = (d: number) => {
    if (!startDate || !endDate) return false;
    const date = new Date(year, month, d);
    return date > startDate && date < endDate;
  };

  return (
    <div className="grid grid-cols-7" style={{ width: 224 }}>
      {DAY_NAMES.map(d => (
        <div key={d} className="text-center text-xs text-gray-400 pb-2 font-normal" style={{ width: 32 }}>
          {d}
        </div>
      ))}
      {cells.map((day, i) => {
        if (!day) return <div key={i} style={{ width: 32, height: 32 }} />;
        const start = isStart(day);
        const end = isEnd(day);
        const inRange = isInRange(day);
        return (
          <div
            key={i}
            onClick={() => onSelectDate(new Date(year, month, day))}
            style={{ width: 32, height: 32 }}
            className={`flex items-center justify-center text-sm cursor-pointer select-none rounded-full
              ${start || end ? 'bg-gray-900 text-white' : ''}
              ${inRange ? 'bg-blue-50 text-blue-700 rounded-none' : ''}
              ${!start && !end && !inRange ? 'text-gray-700 hover:bg-gray-100' : ''}
            `}
          >
            {day}
          </div>
        );
      })}
    </div>
  );
}

export default function ComparisonDatePicker({ compareEnabled, compareType, onApply }: ComparisonDatePickerProps) {
  const initOption = (): CompareOption => {
    if (!compareEnabled) return 'none';
    return compareType === 'previous_year' ? 'previous_year' : 'previous_month';
  };


  const [open, setOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<CompareOption>(initOption);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOut = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOut);
    return () => document.removeEventListener('mousedown', handleOut);
  }, [open]);

  const nextMonth = {
    year: calMonth.month === 11 ? calMonth.year + 1 : calMonth.year,
    month: (calMonth.month + 1) % 12,
  };

  const handleSelectDate = (date: Date) => {
    if (!startDate || (startDate && endDate)) {
      setStartDate(date);
      setEndDate(null);
      setStartInput(formatDate(date));
      setEndInput('');
    } else {
      if (date < startDate) {
        setEndDate(startDate);
        setStartDate(date);
        setStartInput(formatDate(date));
        setEndInput(formatDate(startDate));
      } else {
        setEndDate(date);
        setEndInput(formatDate(date));
      }
    }
  };

  const handleOpen = () => {
    setSelectedOption(initOption());
    setOpen(v => !v);
  };

  const handleApply = () => {
    if (selectedOption === 'none') {
      onApply(false, 'previous_period');
    } else if (selectedOption === 'previous_year') {
      onApply(true, 'previous_year');
    } else {
      onApply(true, 'previous_period');
    }
    setOpen(false);
  };

  const navPrev = () =>
    setCalMonth(p => ({ year: p.month === 0 ? p.year - 1 : p.year, month: p.month === 0 ? 11 : p.month - 1 }));

  const navNext = () =>
    setCalMonth(p => ({ year: p.month === 11 ? p.year + 1 : p.year, month: (p.month + 1) % 12 }));

  return (
    <div className="relative" ref={pickerRef}>
      <Button
        variant={compareEnabled ? 'default' : 'outline'}
        size="sm"
        onClick={handleOpen}
        className={compareEnabled ? 'bg-indigo-600 hover:bg-indigo-700' : ''}
      >
        <GitCompare className="h-4 w-4 mr-1" />
        Comparer
      </Button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
          style={{ width: 760 }}
        >
          <div className="flex">
            {/* Left panel: comparison options */}
            <div className="border-r border-gray-100 py-2 flex-shrink-0" style={{ width: 210 }}>
              {OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setSelectedOption(opt.id)}
                  className={`w-full text-left px-4 py-2.5 text-sm flex items-start justify-between gap-2 transition-colors
                    ${selectedOption === opt.id ? 'font-semibold text-gray-900' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <span className="leading-tight flex-1">{opt.label}</span>
                  <div className="flex-shrink-0 mt-0.5">
                    {selectedOption === opt.id && <Check className="h-4 w-4" />}
                  </div>
                </button>
              ))}
            </div>

            {/* Right panel: date inputs + calendar */}
            <div className="flex-1 p-5">
              {/* Date inputs row */}
              <div className="flex items-center gap-3 mb-5">
                <input
                  type="text"
                  placeholder="AAAA-MM-JJ"
                  value={startInput}
                  onChange={e => setStartInput(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                  style={{ width: 150 }}
                />
                <span className="text-gray-400 text-lg">→</span>
                <input
                  type="text"
                  placeholder="AAAA-MM-JJ"
                  value={endInput}
                  onChange={e => setEndInput(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                  style={{ width: 150 }}
                />
                <button className="ml-auto p-1.5 text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg">
                  <Clock className="h-4 w-4" />
                </button>
              </div>

              {/* Calendar header: ← Month Year   Month Year → */}
              <div className="flex items-center mb-3">
                <button onClick={navPrev} className="p-1 hover:bg-gray-100 rounded mr-1">
                  <ChevronLeft className="h-4 w-4 text-gray-500" />
                </button>
                <div className="flex flex-1">
                  <div className="flex-1 text-center font-semibold text-sm">
                    {MONTH_NAMES[calMonth.month]} {calMonth.year}
                  </div>
                  <div className="flex-1 text-center font-semibold text-sm">
                    {MONTH_NAMES[nextMonth.month]} {nextMonth.year}
                  </div>
                </div>
                <button onClick={navNext} className="p-1 hover:bg-gray-100 rounded ml-1">
                  <ChevronRight className="h-4 w-4 text-gray-500" />
                </button>
              </div>

              {/* Two month grids */}
              <div className="flex gap-4">
                <MonthGrid
                  year={calMonth.year}
                  month={calMonth.month}
                  startDate={startDate}
                  endDate={endDate}
                  onSelectDate={handleSelectDate}
                />
                <div className="w-px bg-gray-100 self-stretch" />
                <MonthGrid
                  year={nextMonth.year}
                  month={nextMonth.month}
                  startDate={startDate}
                  endDate={endDate}
                  onSelectDate={handleSelectDate}
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button
              size="sm"
              onClick={handleApply}
              className="bg-gray-900 hover:bg-gray-800 text-white"
            >
              Appliquer
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
