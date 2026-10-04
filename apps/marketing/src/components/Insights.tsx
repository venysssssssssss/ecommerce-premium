import { Lightbulb, Check, EyeOff, PackageX, Trophy } from 'lucide-react';

const INSIGHTS = [
  {
    tone: 'danger',
    icon: PackageX,
    tag: 'URGENTE',
    title: '1 pedido pago aguardando envio',
    why: 'Há pedidos pagos que ainda não chegaram ao envio ou à retirada.',
    cta: 'Ver pedidos',
  },
  {
    tone: 'accent',
    icon: Lightbulb,
    tag: 'OPORTUNIDADE',
    title: '2 produtos com estoque parado',
    why: 'Publicados, com estoque, sem vender nos últimos 30 dias. Sugestão: promoção Pix.',
    cta: 'Criar promoção',
  },
  {
    tone: 'info',
    icon: Trophy,
    tag: 'INFO',
    title: 'Produto campeão — destacar na home',
    why: 'Um produto vendeu acima da média recente. Merece vitrine.',
    cta: 'Ver produto',
  },
];

/** Cards reais do padrão "O que fazer hoje" do admin: dado → contexto → ação. */
export function Insights() {
  return (
    <section className="section" id="insights" data-scene="insight">
      <div className="wrap">
        <header className="section-head">
          <p className="eyebrow mono">
            <span className="dot">●</span> INSIGHTS AUTOMÁTICOS
          </p>
          <h2>Veja o que aconteceu. Saiba o que fazer.</h2>
          <p>
            Sinais calculados do funil, ABC, estoque e pedidos viram ações práticas — com o porquê
            ao lado. Não é painel para contemplar. É fila de trabalho.
          </p>
        </header>

        <div className="ins-grid">
          {INSIGHTS.map((c) => (
            <article key={c.title} className={`ins-card ins-${c.tone}`}>
              <div className="ins-top">
                <span className="ins-tag mono">{c.tag}</span>
                <c.icon size={18} className="ins-icon" aria-hidden="true" />
              </div>
              <h3 className="ins-title">{c.title}</h3>
              <p className="ins-why">
                <span className="mono ins-why-label">POR QUE APARECEU</span>
                {c.why}
              </p>
              <div className="ins-actions">
                <a className="btn btn-primary btn-sm" href="#planos">
                  {c.cta}
                </a>
                <button type="button" className="ins-ghost mono" aria-label="Concluir ação">
                  <Check size={13} aria-hidden="true" /> CONCLUIR
                </button>
                <button type="button" className="ins-ghost mono" aria-label="Ocultar sugestão">
                  <EyeOff size={13} aria-hidden="true" /> OCULTAR
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
