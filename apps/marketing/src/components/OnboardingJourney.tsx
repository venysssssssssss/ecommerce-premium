import { Check, Palette, Plus, Rocket, Store, Upload } from 'lucide-react';

/**
 * OnboardingJourney — Ato 09: os 5 passos reais do wizard (e2e 07-onboarding).
 * Sem promessa de minutos: "do zero à loja no ar, em poucos passos."
 */
const STEPS = [
  { icon: Store, title: 'Dados da loja', desc: 'Nome, segmento, contato.' },
  { icon: Palette, title: 'Template', desc: 'Hangar, Obra, Bossa ou personalizado.' },
  { icon: Rocket, title: 'Tema', desc: 'Paleta, fonte, modo claro/escuro.' },
  { icon: Upload, title: 'Produtos', desc: 'Cadastre ou importe por CSV.' },
  { icon: Check, title: 'No ar', desc: 'Checklist de publicação — e a vitrine vive.' },
] as const;

export function OnboardingJourney({ appUrl }: { appUrl: string }) {
  return (
    <section className="act act-tint onto" id="comecar" data-scene="onboarding">
      <div className="wrap">
        <header className="act-head">
          <p className="act-kicker mono">
            <span className="dot">●</span> COMO COMEÇAR
          </p>
          <h2 className="act-title">
            Do zero à loja no ar,
            <br />
            <span className="act-green">em poucos passos.</span>
          </h2>
        </header>

        <div className="onto-steps">
          {STEPS.map((s) => (
            <div key={s.title} className="onto-step">
              <Plus size={15} className="onto-arrow" aria-hidden="true" />
              <s.icon size={17} className="pipe-ic" aria-hidden="true" />
              <strong>{s.title}</strong>
              <span>{s.desc}</span>
            </div>
          ))}
        </div>

        <p className="onto-note">
          <span className="dot">●</span> ASSIM É O CADASTRO REAL — MESMOS 5 PASSOS DO PRODUTO
        </p>
      </div>
    </section>
  );
}
