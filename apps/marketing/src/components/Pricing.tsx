import { Check } from 'lucide-react';

const PLANS = [
  {
    name: 'Starter',
    price: 89,
    desc: 'Para começar com operação enxuta e KPIs essenciais.',
    limits: ['300 produtos', '1 loja', '3 usuários', '500 pedidos/mês', '2% por transação'],
    extra: ['KPIs básicos', 'Cupons e WhatsApp'],
    recommended: false,
  },
  {
    name: 'Growth',
    price: 249,
    desc: 'O recomendado: funil, cohort, curva ABC e insights automáticos.',
    limits: ['3.000 produtos', '3 lojas', '10 usuários', '5.000 pedidos/mês', '1% por transação'],
    extra: ['Insights automáticos', 'Cohort e funil', 'Curva ABC', 'Multi-marca'],
    recommended: true,
  },
  {
    name: 'Scale',
    price: 599,
    desc: 'Escala com exportação, relatórios avançados e API.',
    limits: ['Produtos ilimitados', '10 lojas', 'Usuários ilimitados', 'Pedidos ilimitados', '0,5% por transação'],
    extra: ['Exportação', 'Relatórios avançados', 'API'],
    recommended: false,
  },
];

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
});

/** Planos fiéis a apps/api/src/domain/plans.py. Trial cai no Growth por 20 dias. */
export function Pricing({ appUrl }: { appUrl: string }) {
  return (
    <section className="section section-tint" id="planos" data-scene="calm">
      <div className="wrap">
        <header className="section-head">
          <p className="eyebrow mono">
            <span className="dot">●</span> PLANOS
          </p>
          <h2>Preço simples. Sem susto no fim do mês.</h2>
          <p>
            Teste o <strong>Growth</strong> grátis por <strong>20 dias</strong>. Depois, escolha o
            plano ou cancele — sem cobrança automática escondida.
          </p>
        </header>

        <div className="plans">
          {PLANS.map((p) => (
            <article key={p.name} className={`plan${p.recommended ? ' plan-recommended' : ''}`}>
              {p.recommended && <span className="plan-flag mono">RECOMENDADO</span>}
              <h3 className="plan-name">{p.name}</h3>
              <p className="plan-desc">{p.desc}</p>
              <p className="plan-price">
                <span className="plan-value">{brl.format(p.price)}</span>
                <span className="plan-per mono">/mês</span>
              </p>
              <ul className="plan-limits mono">
                {p.limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <ul className="plan-extra">
                {p.extra.map((e) => (
                  <li key={e}>
                    <Check size={14} className="plan-check" aria-hidden="true" /> {e}
                  </li>
                ))}
              </ul>
              <a
                className={`btn ${p.recommended ? 'btn-primary' : 'btn-outline'} btn-block`}
                href={`${appUrl}/onboarding`}
              >
                {p.recommended ? 'Testar 20 dias grátis' : 'Começar'}
              </a>
            </article>
          ))}
        </div>
        <p className="plans-note mono">VALORES DO CATÁLOGO ATUAL · TAXA SOBRE TRANSAÇÃO POR PLANO</p>
      </div>
    </section>
  );
}
