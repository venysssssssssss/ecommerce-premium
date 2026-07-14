import { BillingTab } from '@/components/settings/BillingTab';

export default function PlanoPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Planos e uso</p>
        <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">
          Plano
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Planos disponíveis, plano atual da conta e serviços oferecidos.
        </p>
      </div>
      <BillingTab />
    </div>
  );
}
