'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, AlertTriangle, ShoppingBag, Star, Clock, CheckCheck } from 'lucide-react';
import { api } from '@/lib/api';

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

  const { data } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => api.get<{ data: Notification[] }>('/admin/notifications', { limit: 20 }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const notifications = data?.data || [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const qc = useQueryClient();

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/admin/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  function getIcon(type: string) {
    switch (type) {
      case 'low_stock': return <AlertTriangle className="h-4 w-4 text-[#C0392B]" strokeWidth={1.6} />;
      case 'pending_order': return <ShoppingBag className="h-4 w-4 text-green-700" strokeWidth={1.6} />;
      case 'pending_review': return <Star className="h-4 w-4 text-[#A66A00]" strokeWidth={1.6} />;
      default: return <Bell className="h-4 w-4 text-ink-400" strokeWidth={1.6} />;
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-md p-2 text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-950"
        aria-label={`Notificações${unreadCount > 0 ? ` — ${unreadCount} não lidas` : ''}`}
      >
        <Bell className="h-5 w-5" strokeWidth={1.6} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--danger)] text-[9px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lg">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
              <h3 className="text-sm font-semibold">Notificações</h3>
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
                  Nenhuma notificação
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex cursor-pointer items-start gap-3 border-b border-ink-200/70 px-4 py-3 transition-colors hover:bg-ink-50 ${
                      !n.is_read ? 'bg-green-50/60' : ''
                    }`}
                    onClick={() => {
                      if (!n.is_read) markReadMutation.mutate(n.id);
                      if (n.link) window.location.href = n.link;
                    }}
                  >
                    <div className="mt-0.5">{getIcon(n.type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="line-clamp-2 text-xs text-ink-500">{n.message}</p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-ink-400">
                        <Clock className="h-2.5 w-2.5" strokeWidth={1.6} />
                        {new Date(n.created_at).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    {!n.is_read && (
                      <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
