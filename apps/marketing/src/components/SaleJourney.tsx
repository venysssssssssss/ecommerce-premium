import { ArrowRight, ArrowUpRight, Bell, Boxes, ClipboardList, Smartphone } from 'lucide-react';

/**
 * SaleJourney — Ato 02: uma venda inteira atravessando o sistema.
 * 3 beats (escuridade de continuidade) + pipeline claro do pedido.
 * Todo dado vem de flows reais do produto (assisted_sales, checkout, growth.py).
 */
const STEPS = [
  {
    num: '01 · VITRINE',
    title: 'Cliente entra na vitrine.',
    desc: 'Loja com a sua cara — Hangar, Obra, Bossa ou tema próprio — e produto com prova real: condição, bateria, garantia.',
    img: '/captures/sf-plp.jpg',
    cap: 'PLP · VITRINE REAL',
  },
  {
    num: '02 · CARRINHO',
    title: 'Escolhe e cria o carrinho.',
    desc: 'Cupom aplicado no ato, carrinho compartilhável por WhatsApp, Pix com desconto visível.',
    img: '/captures/sf-cart.jpg',
    cap: 'CARRINHO · CUPOM E FRETE',
  },
  {
    num: '03 · CHECKOUT',
    title: 'Finaliza em três blocos.',
    desc: 'CPF/CNPJ validado no ato, retirada na loja ou entrega, Pix (QR + copia-e-cola), cartão até 12× ou boleto.',
    img: '/captures/sf-checkout.jpg',
    cap: 'CHECKOUT · DADOS + ENTREGA',
  },
] as const;

const PIPE = [
  { icon: ClipboardList, title: 'Pedido criado', desc: 'Status pendente → pago', code: 'TC-2026-000218' },
  { icon: Boxes, title: 'Estoque reservado', desc: 'Reserva de 30 min + baixa', code: 'RESERVA · 30 MIN' },
  { icon: Bell, title: 'Cliente notificado', desc: 'E-mail + WhatsApp da loja', code: 'ORDER_PAID' },
  { icon: ClipboardList, title: 'Preparação', desc: 'Kanban por status até entrega', code: 'PEDIDOS' },
  { icon: ArrowUpRight, title: 'Entrada no dashboard', desc: 'Evento vira KPI no painel', code: 'EVENTO → KPI' },
] as const;

export function SaleJourney() {
  return (
    <>
      {/* A-B: a venda acontece (fundos de continuidade) */}
      <section className="sale" id="venda" data-scene="sale">
        <div className="wrap">
          <p className="sale-check mono">UMA VENDA · UM SISTEMA INTEIRO TRABALHANDO</p>
          <header className="act-head">
            <h2 className="act-title">
              Siga uma venda de verdade
              <br />
              <span className="act-green">do primeiro clique ao Pix pago.</span>
            </h2>
          </header>

          <div className="sale-stage">
            {STEPS.map((s) => (
              <article key={s.num} className="sale-step">
                <p className="sale-step-num mono">{s.num}</p>
                <strong>{s.title}</strong>
                <p>{s.desc}</p>
                <div className="sale-shot">
                  <img src={s.img} alt={s.cap} loading="lazy" width={720} height={500} />
                </div>
                <p className="sale-step-num mono" style={{ marginTop: 2 }}>
                  {s.cap}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* C: Pix/wa.me + pipeline do pedido (transição para o claro) */}
      <section className="pix" data-scene="pix">
        <div className="wrap pix-grid">
          <div>
            <p className="act-kicker on-ink mono">
              <span className="dot">●</span> PAGAMENTO E MENSAGEM
            </p>
            <h2 className="act-title">
              Pix confirmado.
              <br />
              <span className="act-green">Pedido #AS-260904 no ar.</span>
            </h2>
            <div className="pix-steps">
              <div className="pix-step">
                <span className="pix-dot">
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
                <div>
                  <strong>Pix copia-e-cola gerado</strong>
                  <span>QR code, código e expiração — via Mercado Pago ou Stripe, na conta do lojista.</span>
                </div>
              </div>
              <div className="pix-step">
                <span className="pix-dot">
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
                <div>
                  <strong>Pagamento confirmado em segundos</strong>
                  <span>Webhook atualiza o pedido, o estoque e o cliente no mesmo instante.</span>
                </div>
              </div>
              <div className="pix-step">
                <span className="pix-dot">
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
                <div>
                  <strong>Cliente recebe a confirmação</strong>
                  <span>Template order_paid — e-mail real da loja, prontinho para enviar.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="wa-bubble">
            <p className="wa-head mono">WhatsApp · VENDA ASSISTIDA</p>
            <p className="wa-msg">
              Olá, Mariana! <span className="wa-strong">Pedido AS-260904</span> criado:
              <br />
              • iPhone 15 Pro Max Seminovo — <span className="wa-strong">R$ 4.299</span>
              <br />
              • Capinha MagSafe Premium — <span className="wa-strong">R$ 119</span>
              <br />
              <span className="wa-strong">
                Total <span className="wa-amount">R$ 4.221,05</span>
              </span>{' '}
              no Pix copia-e-cola:{" "}
              <span className="wa-amount">00020126BR.GOV.BCB.PIX…</span>
              <br />
              Pagar: <span className="wa-strong">fastshopping.com/pedido/AS-260904</span>
            </p>
            <p className="wa-foot mono">
              <span>MENSAGEM PRONTA DO SISTEMA</span>
              <span>ESTOQUE JÁ RESERVADO</span>
            </p>
          </div>
        </div>
      </section>

      {/* D: pipeline do pedido em fundo claro */}
      <section className="act act-tint" id="pipeline" data-scene="pipeline">
        <div className="wrap">
          <header className="act-head">
            <p className="act-kicker mono">
              <span className="dot">●</span> DEPOIS DO PAGAMENTO
            </p>
            <h2 className="act-title">
              O pedido entra na operação
              <br />
              <span className="act-green">antes de você pisar no admin.</span>
            </h2>
          </header>
          <div className="pipe">
            {PIPE.map((n, i) => (
              <div key={n.title} className={`pipe-node${i === 0 ? ' is-signal' : ''}`}>
                <n.icon size={18} className="pipe-ic" aria-hidden="true" />
                <strong>{n.title}</strong>
                <span>{n.desc}</span>
                <p className="pipe-code mono">{n.code}</p>
              </div>
            ))}
          </div>
          <p className="act-foot mono">
            FLUXO REAL · PEDIDO → ESTOQUE → CLIENTE → KANBAN → DASHBOARD
          </p>
        </div>
      </section>
    </>
  );
}

/* ícone usado no Ato 02 → mantido aqui para não criar arquivo extra */
export { Smartphone };
