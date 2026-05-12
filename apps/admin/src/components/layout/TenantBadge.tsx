import { Crown } from 'lucide-react';

interface TenantBadgeProps {
  collapsed?: boolean;
}

export function TenantBadge({ collapsed = false }: TenantBadgeProps) {
  // TODO: When SaaS multi-tenant is ready, fetch from GET /admin/tenant
  const plan = 'Premium';

  if (collapsed) {
    return (
      <div className="flex justify-center py-1" title={`Plano: ${plan}`}>
        <Crown className="h-3.5 w-3.5 text-gold" />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#C9A84C]/10 border border-[#C9A84C]/20 rounded-full text-[10px] font-semibold text-gold">
      <Crown className="h-3 w-3" />
      {plan}
    </div>
  );
}
