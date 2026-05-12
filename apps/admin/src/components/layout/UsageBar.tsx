'use client';

interface UsageBarProps {
  collapsed?: boolean;
}

interface UsageItem {
  label: string;
  used: number;
  limit: number;
  unit: string;
}

export function UsageBar({ collapsed = false }: UsageBarProps) {
  // TODO: When SaaS multi-tenant is ready, fetch from GET /admin/tenant
  const usage: UsageItem[] = [
    { label: 'Produtos', used: 48, limit: 500, unit: '' },
    { label: 'Pedidos/mes', used: 23, limit: 1000, unit: '' },
    { label: 'Armazenamento', used: 1.2, limit: 10, unit: 'GB' },
  ];

  if (collapsed) {
    return null; // Don't show usage bar when collapsed
  }

  return (
    <div className="px-4 py-3 space-y-2">
      <p className="text-[10px] font-semibold text-[#A0A0A0] uppercase tracking-wider mb-2">
        Uso do Plano
      </p>
      {usage.map((item) => {
        const pct = Math.min((item.used / item.limit) * 100, 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex justify-between text-[10px]">
              <span className="text-[#A0A0A0]">{item.label}</span>
              <span className="text-[#F5F5F5] font-medium">
                {item.used}{item.unit} / {item.limit}{item.unit}
              </span>
            </div>
            <div className="h-1 bg-[#242424] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: pct > 80
                    ? 'linear-gradient(90deg, #ef4444, #f59e0b)'
                    : 'linear-gradient(90deg, #C9A84C, #D4B96A)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
