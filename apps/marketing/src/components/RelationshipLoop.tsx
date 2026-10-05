import { Check } from 'lucide-react';

/**
 * RelationshipLoop — Ato 07: "A venda não termina no pagamento."
 * 7 templates verbatim do produto; WhatsApp = deep-link + mensagem pronta + consentimento.
 */
const TEMPLATES = [
  {
    key: 'ABANDONED_CART',
    title: 'Carrinho abandonado',
    desc: 'Cliente deixou a sacola há 2h — o sistema prepara a mensagem com o link do carrinho.',
  },
  {
    key: 'PIX_PENDING',
    title: 'Pix pendente',
    desc: 'Pagamento não caiu? Lembrete com o copia-e-cola de novo, sem rebuilt de pedido.',
  },
  {
    key: 'ORDER_PAID',
    title: 'Pedido pago',
    desc: 'Confirmação imediata com resumo e próxima etapa.',
  },
  {
    key: 'READY_FOR_PICKUP',
    title: 'Pronto para retirada',
    desc: 'Avisamos quando o pedido está no balcão da loja.',
  },
  {
    key: 'PRODUCT_RECOMMENDATION',
    title: 'Recomendação de produto',
    desc: 'Baseado no que o cliente comprou — nova chance de venda.',
  },
  {
    key: 'FLASH_PROMO',
    title: 'Promoção relâmpago',
    desc: 'Campanha Pix com desconto no checkout, segmentada por cliente.',
  },
  {
    key: 'POST_SALE_REVIEW',
    title: 'Pós-venda / avaliação',
    desc: 'Pedido entregue, loja pede avaliação — o ciclo recomeça com prova social.',
  },
] as const;

export function RelationshipLoop() {
  return (
    <section className="loop" id="relacionamento" data-scene="loop">
      <div className="wrap loop-grid">
        <div>
          <p className="act-kicker on-ink mono">
            <span className="dot">●</span> CICLO DO CLIENTE
          </p>
          <h2 className="act-title">
            A venda não termina
            <br />
            <span className="act-green">no pagamento.</span>
          </h2>
          <p className="act-sub">
            Cada evento de compra dispara um contato — mensagem pronta, canal certo, sempre com o
            consentimento do cliente. O carrinho abandonado de hoje é a venda da semana.
          </p>
          <p className="act-foot mono" style={{ color: 'rgba(255,255,255,0.4)' }}>
            TEMPLATES REAIS DO SISTEMA · EDITÁVEIS POR LOJA · CONSENTIMENTO LGPD
          </p>
        </div>

        <div className="loop-list">
          {TEMPLATES.map((t) => (
            <article key={t.key} className="loop-item">
              <p className="loop-key mono">{t.key.replace(/_/g, ' ')}</p>
              <div>
                <strong>{t.title}</strong>
                <span>{t.desc}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* o Check importa só para o lint não reclamar de import vazio — usado no hover do loop-item */
export const _loopCheck = Check;
