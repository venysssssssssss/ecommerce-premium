'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, AlertTriangle, ShoppingBag, Star, Clock, CheckCheck, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';

interface Notification {
  id: string;
  type: 'low_stock' | 'pending_order' | 'pending_review' | 'system';
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  link?: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => api.get<{ data: Notification[] }>('/admin/notifications', { limit: 20 }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const allNotifications = data?.data || [];
  const notifications = allNotifications.slice(0, 5);
  const unreadCount = allNotifications.filter((n) => !n.is_read).length;

  const qc = useQueryClient();

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/admin/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  function getIcon(type: string) {
    switch (type) {
      case 'low_stock': return <AlertTriangle className="h-4 w-4 text-[var(--danger)]" strokeWidth={1.6} />;
      case 'pending_order': return <ShoppingBag className="h-4 w-4 text-green-700" strokeWidth={1.6} />;
      case 'pending_review': return <Star className="h-4 w-4 text-[var(--warning)]" strokeWidth={1.6} />;
      default: return <Bell className="h-4 w-4 text-ink-400" strokeWidth={1.6} />;
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-md p-2 text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-950"
        aria-label={`Notificacoes${unreadCount > 0 ? ` — ${unreadCount} nao lidas` : ''}`}
      >
        <Bell className="h-5 w-5" strokeWidth={1.6} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--danger)] text-[10px] font-bold text-white px-1 animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          data-testid="notification-panel"
          className="admin-surface absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[var(--border)] shadow-xl animate-[scaleIn_0.2s_ease-out]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
            <h3 className="text-sm font-semibold">Notificacoes</h3>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllReadMutation.mutate()}
                className="flex items-center gap-1 text-xs font-semibold text-green-700 hover:underline"
                aria-label="Marcar todas como lidas"
              >
                <CheckCheck className="h-3 w-3" strokeWidth={1.6} /> Ler todas
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-72 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-400">
                <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                Nenhuma notificacao
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex cursor-pointer items-start gap-3 border-b border-ink-200/70 px-4 py-3 transition-colors hover:bg-ink-50 ${
                    !n.is_read ? 'bg-green-50/60 ring-1 ring-green-100' : ''
                  }`}
                  onClick={() => {
                    if (!n.is_read) markReadMutation.mutate(n.id);
                    if (n.link) window.location.href = n.link;
                  }}
                >
                  <div className="mt-0.5">{getIcon(n.type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{n.title}</p>
                    <p className="line-clamp-2 text-xs text-ink-500">{n.message}</p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-ink-400">
                      <Clock className="h-2.5 w-2.5" strokeWidth={1.6} />
                      {new Date(n.created_at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {!n.is_read && (
                    <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent animate-pulse" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <Link
            href="/notificacoes"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1 px-4 py-2.5 border-t border-ink-200 text-xs font-semibold text-green-700 hover:bg-green-50 transition-colors"
          >
            Ver todas as notificacoes <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      )}
    </div>
  );
}
