import { ArrowUpRight } from 'lucide-react';

/**
 * StorefrontUniverse — Ato 03: "Uma plataforma. Lojas que não parecem iguais."
 * Capturas reais dos templates do sistema + contexto do editor de tema.
 */
const STORES = [
  { img: '/captures/store-hangar.jpg', name: 'Hangar', meta: 'ELETRÔNICOS · DARK TECH' },
  { img: '/captures/store-obra.jpg', name: 'Obra', meta: 'CONSTRUÇÃO · CONCRETO' },
  { img: '/captures/store-bossa.jpg', name: 'Bossa', meta: 'BELEZA · EDITORIAL' },
] as const;

export function StorefrontUniverse() {
  return (
    <section className="act universe" id="vitrines" data-scene="stores">
      <div className="wrap">
        <header className="act-head">
          <p className="act-kicker mono">
            <span className="dot">●</span> VITRINES
          </p>
          <h2 className="act-title">
            Uma plataforma.
            <br />
            Lojas que <span className="act-green">não parecem iguais.</span>
          </h2>
        </header>

        <div className="uni-lane">
          {STORES.map((s) => (
            <article key={s.name} className="uni-card">
              <img src={s.img} alt={`Vitrine ${s.name} construída na FastShopping`} loading="lazy" width={640} height={400} />
              <p className="uni-label">
                <strong>{s.name}</strong>
                <span className="mono">{s.meta}</span>
              </p>
            </article>
          ))}
        </div>

        <p className="uni-edit mono">
          <span className="dot">●</span> TROQUE TUDO PELO EDITOR DE TEMA · PALETA, FONTE E TEXTURA AO VIVO
          <ArrowUpRight size={12} aria-hidden="true" />
        </p>
      </div>
    </section>
  );
}
