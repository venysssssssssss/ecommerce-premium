'use client';

import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

// ── Constants ────────────────────────────────────────────────

export const PERIOD_OPTIONS = [
  { label: 'Hoje', value: '1' },
  { label: '7 dias', value: '7' },
  { label: '30 dias', value: '30' },
  { label: '90 dias', value: '90' },
  { label: 'Personalizado', value: 'custom' },
] as const;

// ── Helpers ──────────────────────────────────────────────────

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ── Mini Calendar ────────────────────────────────────────────

function MiniCalendar({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const [viewDate, setViewDate] = useState(() => {
    if (value) return new Date(value + 'T12:00:00');
    return new Date();
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const selected = value;

  function prevMonth() {
    setViewDate(new Date(year, month - 1, 1));
  }
  function nextMonth() {
    setViewDate(new Date(year, month + 1, 1));
  }

  const today = getTodayStr();

  return (
    <div className="absolute z-20 top-full mt-1 bg-white border border-ink-200 rounded-xl shadow-lg p-3 w-[260px] animate-[scaleIn_0.15s_ease-out]">
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={prevMonth}
          className="p-1 rounded-lg hover:bg-ink-100 text-ink-500"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-xs font-semibold text-ink-700">
          {viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        </span>
        <button
          onClick={nextMonth}
          className="p-1 rounded-lg hover:bg-ink-100 text-ink-500"
          aria-label="Proximo mes"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => (
          <div key={d} className="text-center text-[9px] text-ink-400 font-medium py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isSelected = dateStr === selected;
          const isToday = dateStr === today;

          return (
            <button
              key={day}
              onClick={() => {
                onChange(dateStr);
                onClose();
              }}
              className={`text-center text-xs py-1.5 rounded-lg transition-colors ${
                isSelected
                  ? 'bg-accent text-ink-950 font-bold'
                  : isToday
                    ? 'border border-accent text-ink-950 font-semibold'
                    : 'hover:bg-ink-100 text-ink-600'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Period Selector ──────────────────────────────────────────

export interface PeriodSelectorProps {
  period: string;
  customStart: string;
  customEnd: string;
  onPeriodChange: (v: string) => void;
  onCustomStartChange: (v: string) => void;
  onCustomEndChange: (v: string) => void;
}

export function PeriodSelector({
  period,
  customStart,
  customEnd,
  onPeriodChange,
  onCustomStartChange,
  onCustomEndChange,
}: PeriodSelectorProps) {
  const [calendarOpen, setCalendarOpen] = useState<'start' | 'end' | null>(null);

  return (
    <div className="flex items-center flex-wrap gap-1.5 bg-white rounded-xl p-1 border border-ink-200">
      {PERIOD_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => {
            onPeriodChange(opt.value);
            if (opt.value !== 'custom') {
              setCalendarOpen(null);
            }
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            period === opt.value
              ? 'bg-accent text-ink-950'
              : 'text-ink-500 hover:text-ink-950'
          }`}
        >
          {opt.label}
        </button>
      ))}
      {period === 'custom' && (
        <>
          <div className="relative">
            <button
              onClick={() =>
                setCalendarOpen((v) => (v === 'start' ? null : 'start'))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-600 border border-ink-200 hover:border-accent transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              {customStart
                ? new Date(customStart + 'T12:00:00').toLocaleDateString('pt-BR')
                : 'Inicio'}
            </button>
            {calendarOpen === 'start' && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setCalendarOpen(null)} />
                <MiniCalendar
                  value={customStart}
                  onChange={onCustomStartChange}
                  onClose={() => setCalendarOpen(null)}
                />
              </>
            )}
          </div>
          <span className="text-xs text-ink-400">ate</span>
          <div className="relative">
            <button
              onClick={() =>
                setCalendarOpen((v) => (v === 'end' ? null : 'end'))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-600 border border-ink-200 hover:border-accent transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              {customEnd
                ? new Date(customEnd + 'T12:00:00').toLocaleDateString('pt-BR')
                : 'Fim'}
            </button>
            {calendarOpen === 'end' && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setCalendarOpen(null)} />
                <MiniCalendar
                  value={customEnd}
                  onChange={onCustomEndChange}
                  onClose={() => setCalendarOpen(null)}
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
