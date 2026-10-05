import { Package, ShoppingBag, Users } from 'lucide-react';

/**
 * ControlRoom — Ato 05: "Tudo que aconteceu na loja chega aqui."
 * Um painel dominante (dashboard real) + dois recortes reais em profundidade.
 * Sem grade de cards: a sala respira em torno de uma única captura.
 */
export function ControlRoom() {
  return (
    <section className="room" id="sala" data-scene="room">
      <div className="wrap">
        <header className="act-head" style={{ textAlign: 'center', maxWidth: 640, margin: '0 auto' }}>
          <p className="act-kicker mono">
            <span className="dot">●</span> SALA DE CONTROLE
          </p>
          <h2 className="act-title">
            Tudo que aconteceu na loja
            <br />
            <span className="act-green">chega aqui.</span>
          </h2>
        </header>

        <div className="room-stage">
          <aside className="room-side room-side-a" aria-hidden="true">
            <img src="/captures/sf-cart.jpg" alt="" loading="lazy" width={480} height={340} />
          </aside>
          <aside className="room-side room-side-b" aria-hidden="true">
            <img src="/captures/sf-checkout.jpg" alt="" loading="lazy" width={460} height={340} />
          </aside>

          <figure className="room-main">
            <img
              src="/captures/admin-dashboard.jpg"
              alt="Admin FastShopping: o que fazer hoje, KPIs, funil e insights automáticos"
              loading="lazy"
              width={1280}
              height={720}
            />
          </figure>
        </div>

        <div className="room-legend">
          <span className="room-pill mono">
            <ShoppingBag size={12} aria-hidden="true" /> PEDIDOS · KANBAN POR STATUS
          </span>
          <span className="room-pill mono">
            <Package size={12} aria-hidden="true" /> PRODUTOS · IMPORT CSV
          </span>
          <span className="room-pill mono">
            <Package size={12} aria-hidden="true" /> ESTOQUE · RESERVA E BAIXA
          </span>
          <span className="room-pill mono">
            <Users size={12} aria-hidden="true" /> CLIENTES · SEGMENTOS E LTV
          </span>
        </div>
      </div>
    </section>
  );
}
