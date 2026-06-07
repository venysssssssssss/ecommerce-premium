import { BillingTab } from '@/components/settings/BillingTab';

export default function AssinaturaPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Planos e uso</p>
        <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">
          Assinatura
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Plano atual, trial, limites e próximos upgrades em um lugar só.
        </p>
      </div>
      <BillingTab />
    </div>
  );
}
