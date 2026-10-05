import { Check } from 'lucide-react';

/**
 * Pricing — Ato 10: valores reais de apps/api/src/domain/plans.py.
 * "Para quem é cada plano" na frente dos limites; Growth recomendado = trial.
 */
const PLANS = [
  {
    name: 'Starter',
    who: 'Para colocar a operação em ordem.',
    price: 89,
    limits: ['300 produtos', '1 loja', '3 usuários', '500 pedidos/mês', '2% por transação'],
    extra: ['Vitrine completa', 'Pix, cartão e boleto', 'WhatsApp + cupons'],
    recommended: false,
  },
  {
    name: 'Growth',
    who: 'Para entender e acelerar o que já vende.',
    price: 249,
    limits: ['3.000 produtos', '3 lojas', '10 usuários', '5.000 pedidos/mês', '1% por transação'],
    extra: ['Insights automáticos', 'Funil e curva ABC', 'Multi-marca'],
    recommended: true,
  },
  {
    name: 'Scale',
    who: 'Para operar várias marcas e integrar o negócio.',
    price: 599,
    limits: ['Produtos ilimitados', '10 lojas', 'Usuários ilimitados', 'Pedidos ilimitados', '0,5% por transação'],
    extra: ['Exportação', 'Relatórios avançados', 'API'],
    recommended: false,
  },
] as const;

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
});

export function Pricing({ appUrl }: { appUrl: string }) {
  return (
    <section className="act planos" id="planos" data-scene="planos">
      <div className="wrap">
        <header className="act-head">
          <p className="act-kicker mono">
            <span className="dot">●</span> PLANOS
          </p>
          <h2 className="act-title">
            Preço simples.
            <br />
            <span className="act-green">Sem susto no fim do mês.</span>
          </h2>
          <p className="act-sub">
            O teste grátis de <strong>20 dias</strong> roda no <strong>Growth</strong> — o plano
            completo, com inteligência. Depois, escolha Starter, Growth ou Scale. Ou cancele.
          </p>
        </header>

        <div className="plans">
          {PLANS.map((p) => (
            <article key={p.name} className={`plan${p.recommended ? ' plan-recommended' : ''}`}>
              {p.recommended && <span className="plan-flag mono">RECOMENDADO</span>}
              <h3 className="plan-name">{p.name}</h3>
              <p className="plan-who">{p.who}</p>
              <p className="plan-price">
                <span className="plan-value">{brl.format(p.price)}</span>
                <span className="plan-per mono">/MÊS</span>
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
                {p.recommended ? 'Testar 20 dias grátis' : 'Começar agora'}
              </a>
            </article>
          ))}
        </div>
        <p className="plans-note mono">
          VALORES DO CATÁLOGO ATUAL · TAXA SOBRE TRANSAÇÃO POR PLANO · ANUAL COM DESCONTO
        </p>
      </div>
    </section>
  );
}
