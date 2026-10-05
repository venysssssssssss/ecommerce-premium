import { Lightbulb, PackageCheck, Trophy } from 'lucide-react';

/**
 * IntelligenceEngine — Ato 06: "Cada número tem um próximo passo."
 * Esquerda: densidade real do dashboard (a prova bruta).
 * Direita: as ações verbatim do growth.py — dado → contexto → ação.
 */
const ACTIONS = [
  {
    tone: 'urgente',
    icon: PackageCheck,
    tag: 'URGENTE',
    title: '1 pedido pago aguardando envio',
    why: 'Há pedidos pagos que ainda não chegaram ao envio ou à retirada.',
  },
  {
    tone: 'oportunidade',
    icon: Lightbulb,
    tag: 'OPORTUNIDADE',
    title: '2 produtos com estoque parado — criar promoção Pix',
    why: 'Liquida estoque sem mexer em marketplace. Produtos publicados com estoque, sem venda há 30 dias.',
  },
  {
    tone: 'info',
    icon: Trophy,
    tag: 'CAMPEÃO',
    title: 'Curva ABC: proteger campeão',
    why: 'Película 3D Privacidade lidera receita no período. Priorize estoque e destaque na home.',
  },
] as const;

export function IntelligenceEngine() {
  return (
    <section className="act num" id="insights" data-scene="insight">
      <div className="wrap num-grid">
        <div>
          <p className="act-kicker mono">
            <span className="dot">●</span> INTELIGÊNCIA COMERCIAL
          </p>
          <h2 className="act-title">
            Cada número
            <br />
            tem um <span className="act-green">próximo passo.</span>
          </h2>
          <p className="act-sub">
            O painel mostra a operação inteira — faturamento, funil, ABC, estoque, horários. Demais
            para ler tudo. Por isso a FastShopping reduz para o que exige decisão hoje.
          </p>
          <div className="num-actions">
            {ACTIONS.map((a) => (
              <article key={a.tag} className={`num-action ${a.tone}`}>
                <span className={`num-action-ic ${a.tone}`}>
                  <a.icon size={17} aria-hidden="true" />
                </span>
                <div>
                  <p className="num-tag mono">{a.tag}</p>
                  <strong>{a.title}</strong>
                  <p>{a.why}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="num-density">
          <img
            src="/captures/admin-dashboard.jpg"
            alt="Dashboard real da FastShopping com KPIs, funil e insights"
            loading="lazy"
            width={1280}
            height={720}
          />
          <p className="num-density-tag mono">DASHBOARD REAL · 30 DIAS · 100+ SINAIS</p>
        </div>
      </div>
    </section>
  );
}
