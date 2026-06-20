'use client';

import { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatAutoRefresh } from '@/hooks/useAutoRefresh';
import { PeriodSelector } from '@/components/dashboard/PeriodSelector';

// ── Greeting logic ───────────────────────────────────────────

const PHRASES = [
  'Hora de crescer 🚀',
  'Bora vender mais!',
  'Foco no resultado 💪',
  'Cada pedido importa.',
  'Dados mostram o caminho.',
] as const;

function getGreeting(): { text: string; emoji: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'Bom dia', emoji: '🌅' };
  if (h >= 12 && h < 18) return { text: 'Boa tarde', emoji: '☀️' };
  return { text: 'Boa noite', emoji: '🌙' };
}

function getUserName(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem('fastshopping_admin_user');
    if (!raw) return '';
    return JSON.parse(raw)?.name ?? '';
  } catch {
    return '';
  }
}

function getPhrase(): string {
  return PHRASES[Math.floor(Math.random() * PHRASES.length)];
}

// ── Types ────────────────────────────────────────────────────

export interface DashboardHeaderProps {
  period: string;
  customStart: string;
  customEnd: string;
  onPeriodChange: (v: string) => void;
  onCustomStartChange: (v: string) => void;
  onCustomEndChange: (v: string) => void;
  seconds: number;
  onRefresh: () => void;
}

// ── Component ────────────────────────────────────────────────

export function DashboardHeader({
  period,
  customStart,
  customEnd,
  onPeriodChange,
  onCustomStartChange,
  onCustomEndChange,
  seconds,
  onRefresh,
}: DashboardHeaderProps) {
  const [greeting, setGreeting] = useState({ text: 'Dashboard', emoji: '' });
  const [userName, setUserName] = useState('');
  const [phrase, setPhrase] = useState('');

  useEffect(() => {
    setGreeting(getGreeting());
    setUserName(getUserName());
    setPhrase(getPhrase());
  }, []);

  const title = userName
    ? `${greeting.emoji} ${greeting.text}, ${userName}`
    : `${greeting.emoji} ${greeting.text}`;

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">
          {title}
        </h1>
        <p className="text-ink-500 text-sm mt-1">
          {phrase || 'Visao geral do negocio'}
        </p>
      </div>

      <div className="flex items-center gap-3">
        {/* Auto-refresh indicator */}
        <div className="flex items-center gap-1.5 text-xs text-ink-400">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-[countdownPulse_2s_ease-in-out_infinite]" />
          <span>Atualizado ha {formatAutoRefresh(seconds)}</span>
          <button
            onClick={onRefresh}
            className="p-1 rounded-lg hover:bg-ink-100 text-ink-400 hover:text-ink-600 transition-colors"
            aria-label="Atualizar dados"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Period selector */}
        <PeriodSelector
          period={period}
          customStart={customStart}
          customEnd={customEnd}
          onPeriodChange={onPeriodChange}
          onCustomStartChange={onCustomStartChange}
          onCustomEndChange={onCustomEndChange}
        />
      </div>
    </div>
  );
}
