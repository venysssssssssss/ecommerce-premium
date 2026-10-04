import { ArrowUpRight } from 'lucide-react';
import { HANGAR, OBRA, BOSSA } from '@fastshopping/ui';

const STORES = [
  { preset: HANGAR, blurb: 'Eletrônicos · dark tech · tipografia mono' },
  { preset: OBRA, blurb: 'Construção · concreto quente · display bold' },
  { preset: BOSSA, blurb: 'Beleza · editorial creme · serifada' },
];

/** Vitrines reais: tokens e fontes oficiais dos presets do monorepo. */
export function Themes() {
  return (
    <section className="section" id="vitrines" data-scene="stores">
      <div className="wrap">
        <header className="section-head">
          <p className="eyebrow mono">
            <span className="dot">●</span> VITRINES
          </p>
          <h2>Sua marca, não um tema genérico.</h2>
          <p>
            Templates profissionais com identidade própria. Você escolhe no onboarding, ajusta as
            cores e vende com cara de marca grande.
          </p>
        </header>

        <div className="themes-grid">
          {STORES.map(({ preset, blurb }) => (
            <article
              key={preset.template}
              className="theme-card"
              style={{
                background: preset.tokens.paper,
                color: preset.tokens.ink,
                borderRadius: preset.tokens.radius || 18,
              }}
            >
              <header className="theme-head">
                <span
                  className="theme-wordmark"
                  style={{ fontFamily: `'${preset.fonts.display}', system-ui, sans-serif` }}
                >
                  {preset.wordmark}
                </span>
                <span className="theme-badge mono" style={{ background: preset.tokens.accent, color: preset.tokens.accent_ink }}>
                  {preset.template.toUpperCase()}
                </span>
              </header>

              <div className="theme-product" style={{ background: preset.tokens.card }}>
                <div className="theme-swatch" style={{ background: preset.tokens.accent_soft }} />
                <div className="theme-lines">
                  <span style={{ background: preset.tokens.ink_2, width: '70%' }} />
                  <span style={{ background: preset.tokens.mute, width: '40%' }} />
                  <span className="theme-price" style={{ color: preset.tokens.accent }}>
                    R$ 249
                  </span>
                </div>
              </div>

              <footer className="theme-foot">
                <span className="theme-meta mono">{blurb}</span>
                <span className="theme-cta mono" style={{ color: preset.tokens.accent }}>
                  COMPRAR <ArrowUpRight size={12} aria-hidden="true" />
                </span>
              </footer>
            </article>
          ))}
        </div>
        <p className="themes-note mono">TEMAS REAIS DO SISTEMA · PALETA E FONTES DO PRODUTO</p>
      </div>
    </section>
  );
}
