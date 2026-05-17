'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, X, Check, AlertTriangle, ShoppingBag, Star, Clock, CheckCheck } from 'lucide-react';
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
    mutationFn: (id: string) => api.patch(`/admin/notifications/${id}`, { is_read: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.post('/admin/notifications/read-all', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  function getIcon(type: string) {
    switch (type) {
      case 'low_stock': return <AlertTriangle className="h-4 w-4 text-orange-400" />;
      case 'pending_order': return <ShoppingBag className="h-4 w-4 text-blue-400" />;
      case 'pending_review': return <Star className="h-4 w-4 text-yellow-400" />;
      default: return <Bell className="h-4 w-4 text-[#A0A0A0]" />;
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 text-[#A0A0A0] hover:text-gold transition-colors"
        aria-label={`Notificações${unreadCount > 0 ? ` — ${unreadCount} não lidas` : ''}`}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-80 bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl shadow-2xl z-50 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#2E2E2E]">
              <h3 className="text-sm font-semibold">Notificações</h3>
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllReadMutation.mutate()}
                  className="text-xs text-gold hover:underline flex items-center gap-1"
                  aria-label="Marcar todas como lidas"
                >
                  <CheckCheck className="h-3 w-3" /> Ler todas
                </button>
              )}
            </div>

            {/* List */}
            <div className="max-h-72 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#707070]">
                  <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                  Nenhuma notificação
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start gap-3 px-4 py-3 border-b border-[#2E2E2E]/50 hover:bg-surface/50 transition-colors cursor-pointer ${
                      !n.is_read ? 'bg-[#C9A84C]/5' : ''
                    }`}
                    onClick={() => {
                      if (!n.is_read) markReadMutation.mutate(n.id);
                      if (n.link) window.location.href = n.link;
                    }}
                  >
                    <div className="mt-0.5">{getIcon(n.type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="text-xs text-[#A0A0A0] line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-[#707070] mt-1 flex items-center gap-1">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(n.created_at).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    {!n.is_read && (
                      <div className="w-2 h-2 bg-gold rounded-full mt-2 shrink-0" />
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
