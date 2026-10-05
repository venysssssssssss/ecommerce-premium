import { ArrowRight, Check } from 'lucide-react';

/**
 * AssistedCommerce — Ato 04: "Nem toda venda começa no carrinho."
 * O vendedor monta o pedido no admin, o sistema reserva estoque, gera Pix
 * e a mensagem pronta para WhatsApp (deep-link wa.me — V1 é Pix).
 * Direita: a conversa como a cliente recebe.
 */
const FLOW = [
  { step: '1', title: 'Cliente chama no WhatsApp', desc: 'Pergunta por uma peça, um modelo, um valor.' },
  { step: '2', title: 'Vendedor monta no FastShopping', desc: 'Seleciona produtos com preço Pix e estoque ao vivo.' },
  { step: '3', title: 'Estoque reservado por 30 min', desc: 'O sistema trava a peça para ninguém mais levar.' },
  { step: '4', title: 'Pix + link de pagamento gerados', desc: 'Copia-e-cola e página de pagamento, prontos.' },
  { step: '5', title: 'Mensagem pronta no WhatsApp', desc: 'O vendedor envia; o cliente clica e paga.' },
  { step: '6', title: 'Pedido entra na operação', desc: 'Mesma fila, mesmo kanban, mesmo dashboard da loja.' },
] as const;

export function AssistedCommerce() {
  return (
    <section className="pix assisted" id="assistida" data-scene="assisted">
      <div className="wrap pix-grid">
        <div>
          <p className="act-kicker on-ink mono">
            <span className="dot">●</span> VENDA ASSISTIDA
          </p>
          <h2 className="act-title">
            Nem toda venda
            <br />
            começa no <span className="act-green">carrinho.</span>
          </h2>
          <p className="act-sub">
            Muita venda no Brasil começa no WhatsApp. A FastShopping lida com essa realidade: o
            pedido nasce no admin, o estoque é travado, o Pix é gerado e a mensagem pronta chega na
            conversa. O resto segue no mesmo sistema.
          </p>

          <ol className="ass-flow">
            {FLOW.map((f) => (
              <li key={f.step} className="ass-item">
                <p className="ass-num mono">{f.step}</p>
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.desc}</span>
                </div>
              </li>
            ))}
          </ol>

          <p className="act-foot mono" style={{ color: 'rgba(255,255,255,0.4)' }}>
            VENDA ASSISTIDA V1 · PIX + LINK DE PAGAMENTO · WA.ME DEEP-LINK COM CONSENTIMENTO
          </p>
        </div>

        <div className="wa-bubble">
          <p className="wa-head mono">MENSAGEM PRONTA PARA ENVIAR</p>
          <p className="wa-msg">
            Olá, Ricardo! Separando seu pedido na Fast Shopping Cell:
            <br />
            • iPhone 15 Pro Max Seminovo — <span className="wa-strong">R$ 4.299</span>
            <br />
            • Capinha MagSafe Premium — <span className="wa-strong">R$ 119</span>
            <br />
            <span className="wa-strong">
              Total no Pix <span className="wa-amount">R$ 4.221,05</span>
            </span>{' '}
            (estoque reservado por 30 min)
            <br />
            Pagar por aqui: <span className="wa-strong">fastshopping.com/pedido/AS-260904</span>
          </p>
          <p className="wa-foot mono">
            <span>ENVIAR POR WHATSAPP</span>
            <span>PEDIDO AS-260904 · CRIADO</span>
          </p>
          <p className="wa-ok mono">
            <Check size={12} aria-hidden="true" /> PAGAMENTO RECEBIDO · PEDIDO EM PREPARAÇÃO
          </p>
        </div>
      </div>
    </section>
  );
}

/* ArrowRight: mantém o mesmo import compartilhado com o ato de Pix */
export const _assArrow = ArrowRight;
