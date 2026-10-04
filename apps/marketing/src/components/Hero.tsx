import { ArrowRight, Zap, Package, ShoppingCart, MousePointerClick } from 'lucide-react';

/**
 * Hero — "campo de controle de comércio" vivo.
 * UI plausível do produto (dados ilustrativos), coreografia CSS:
 * grid → panel → linha desenhando → chips em cascata.
 */
export function Hero({ appUrl }: { appUrl: string }) {
  return (
    <section className="hero" data-scene="hero">
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-grid" />
        <div className="hero-rail" />
      </div>

      <div className="wrap hero-inner">
        <div className="hero-copy">
          <p className="hero-eyebrow mono rv" style={{ ['--d' as string]: '.15s' }}>
            <Zap size={13} className="hero-eyebrow-ic" aria-hidden="true" />
            MOTOR DE VENDAS PARA E-COMMERCE
          </p>
          <h1 className="hero-h1">
            <span className="rv" style={{ ['--d' as string]: '.25s' }}>
              Cada número
            </span>
            <span className="rv" style={{ ['--d' as string]: '.36s' }}>
              tem um <em>próximo passo.</em>
            </span>
          </h1>
          <p className="hero-sub rv" style={{ ['--d' as string]: '.5s' }}>
            Loja, pedidos, estoque, pagamentos e clientes no mesmo sistema. A FastShopping organiza
            sua operação e mostra onde agir agora.
          </p>
          <div className="hero-ctas rv" style={{ ['--d' as string]: '.62s' }}>
            <a className="btn btn-primary btn-lg" href={`${appUrl}/onboarding`}>
              Começar agora <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="btn btn-ghost btn-lg" href="#como">
              Ver a plataforma
            </a>
          </div>
          <p className="hero-note mono rv" style={{ ['--d' as string]: '.74s' }}>
            20 dias grátis · sem cartão · Pix, cartão e boleto
          </p>
        </div>

        <div className="hero-stage" aria-hidden="true">
          {/* o cluster 3D (canvas) é o palco; chips DOM flutuam acima dele */}

          <div className="chip chip-a">
            <ShoppingCart size={14} className="chip-ic chip-ic-green" />
            <div>
              <strong>Pedido #8432 pago</strong>
              <span className="mono">R$ 189,90 · PIX</span>
            </div>
          </div>

          <div className="chip chip-b">
            <Package size={14} className="chip-ic" />
            <div>
              <strong>Estoque parado</strong>
              <span className="mono">2 PRODUTOS · AÇÃO SUGERIDA</span>
            </div>
          </div>

          <div className="chip chip-c">
            <MousePointerClick size={14} className="chip-ic" />
            <div>
              <strong>Recupere carrinhos</strong>
              <span className="mono">12 ABERTOS · R$ 1.940</span>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
