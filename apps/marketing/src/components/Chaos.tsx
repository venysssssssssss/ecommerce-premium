import { ArrowRight, Bell, Boxes, ClipboardList, Signal } from 'lucide-react';

const NOISE = [
  'PEDIDO PAGO SEM ENVIO',
  'CARRINHO ABANDONADO HÁ 2H',
  'ESTOQUE ZERADO NO BEST-SELLER',
  'CUPOM USADO 34 VEZES',
  'CLIENTE SUMIU APÓS 1ª COMPRA',
  'PIX PENDENTE EXPIRANDO',
];

const ACTIONS = [
  { icon: ClipboardList, text: 'Envie o pedido hoje e evite reclamação.' },
  { icon: Boxes, text: 'Reponha o campeão antes da campanha.' },
  { icon: Bell, text: 'Recupere o carrinho com uma mensagem.' },
];

/** Escuridão cinematográfica: ruído de operação → três próximos passos. */
export function Chaos() {
  return (
    <section className="chaos" id="como" data-scene="flow">
      <div className="wrap chaos-grid">
        <div className="chaos-copy">
          <p className="eyebrow-dark mono">O PROBLEMA</p>
          <h2 className="chaos-title">
            Operar e-commerce é ruído.
            <br />
            <span>Vender é sinal.</span>
          </h2>
          <p className="chaos-sub">
            Pedidos, estoque, frete, cupons, clientes — tudo grita ao mesmo tempo. A FastShopping
            transforma esse ruído em uma lista curta do que fazer agora.
          </p>
        </div>

        <div className="chaos-panel">
          <div className="chaos-noise" aria-hidden="true">
            {NOISE.map((n, i) => (
              <span key={n} className="mono chaos-noise-item" style={{ ['--d' as string]: `${i * 0.9}s` }}>
                {n}
              </span>
            ))}
          </div>
          <div className="chaos-resolve">
            <div className="chaos-resolve-head mono">
              <Signal size={13} aria-hidden="true" />
              SINAIS → PRÓXIMOS PASSOS
            </div>
            <ul>
              {ACTIONS.map((a) => (
                <li key={a.text}>
                  <a.icon size={16} className="chaos-action-ic" aria-hidden="true" />
                  <span>{a.text}</span>
                  <ArrowRight size={15} className="chaos-action-arrow" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
