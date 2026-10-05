import { ArrowRight, MousePointerClick } from 'lucide-react';

/**
 * Hero — "Da vitrine ao próximo passo."
 * Esquerda: promessa monumental. Direita: vitrine real em primeiro plano;
 * o mundo 3D (canvas) dá a profundidade — sem WebGL, a composição segue íntegra.
 */
export function Hero({ appUrl }: { appUrl: string }) {
  return (
    <section className="hero" id="top" data-scene="hero">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <p className="hero-eyebrow rv" style={{ ['--d' as string]: '.1s' }}>
            <span className="dot">●</span>
            COMMERCE OPERATING SYSTEM · PARA QUEM VENDE
          </p>
          <h1 className="hero-h1">
            <span className="rv" style={{ ['--d' as string]: '.2s' }}>
              Da vitrine
            </span>
            <span className="rv" style={{ ['--d' as string]: '.32s' }}>
              ao <span className="sig">próximo passo.</span>
            </span>
          </h1>
          <p className="hero-sub rv" style={{ ['--d' as string]: '.46s' }}>
            Crie sua loja, venda, receba, opere e cresça no mesmo sistema. Storefront, checkout,
            pedidos, estoque, clientes e inteligência comercial conectados de ponta a ponta.
          </p>
          <div className="hero-ctas rv" style={{ ['--d' as string]: '.58s' }}>
            <a className="btn btn-primary btn-lg" href={`${appUrl}/onboarding`}>
              Testar grátis por 20 dias <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="btn btn-ghost btn-lg" href="#venda">
              Ver uma venda acontecer
            </a>
          </div>
          <p className="hero-note rv" style={{ ['--d' as string]: '.68s' }}>
            20 DIAS DE GROWTH · SEM CARTÃO · PIX, CARTÃO E BOLETO
          </p>
        </div>

        <div className="hero-stage" aria-hidden="true">
          <div className="vitrine-front">
            {/* captura real da vitrine em execução */}
            <img src="/captures/sf-pdp.jpg" alt="" width={1440} height={1000} />
          </div>
          <div className="signal-rail" />
          <div className="chip chip-a">
            <MousePointerClick size={14} className="chip-ic chip-ic-green" />
            <div>
              <strong>Pedido #TC-2026-000218 pago</strong>
              <span className="mono">R$ 4.418,00 · PIX</span>
            </div>
          </div>
          <div className="chip chip-b">
            <MousePointerClick size={14} className="chip-ic" />
            <div>
              <strong>Recupere carrinhos</strong>
              <span className="mono">12 ABERTOS · R$ 1.940</span>
            </div>
          </div>
          <p className="hero-meta">
            <span>VENDA ÚNICA · DO CLIQUE À DECISÃO</span>
            <span>SEM EMENDA</span>
          </p>
        </div>
      </div>
    </section>
  );
}
