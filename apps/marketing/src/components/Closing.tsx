import { ArrowRight } from 'lucide-react';
import { Logo } from '@fastshopping/ui';

/**
 * Closing — Ato 11: Venda. Entenda. Aja.
 * O Signal do mundo 3D sobe e vira o terceiro acento do logo.
 */
export function Closing({ appUrl }: { appUrl: string }) {
  return (
    <>
      <section className="closing" data-scene="final">
        <div className="wrap closing-inner">
          <p className="act-kicker on-ink mono">A SUA OPERAÇÃO, DE PONTA A PONTA</p>
          <h2 className="closing-words">
            <span>Venda.</span>
            <span>Entenda.</span>
            <span className="w-green">Aja.</span>
          </h2>
          <p className="closing-sub">
            Da vitrine ao próximo passo — no mesmo sistema, em um só assinatura. Comece hoje com 20
            dias de Growth, grátis.
          </p>
          <div className="closing-links">
            <a className="btn btn-primary btn-lg" href={`${appUrl}/onboarding`}>
              Testar grátis por 20 dias <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="btn btn-ghost btn-lg btn-on-ink" href={`${appUrl}/login`}>
              Entrar
            </a>
          </div>
          <p className="closing-note mono">SEM CARTÃO · CANCELE QUANDO QUISER</p>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap footer-inner">
          <div className="footer-brand">
            <Logo size="md" style={{ color: '#fff' } as never} />
            <p className="footer-tag">
              O sistema que acompanha a sua venda da vitrine até a próxima decisão.
            </p>
          </div>
          <nav className="footer-nav" aria-label="Rodapé">
            <div>
              <p className="footer-head mono">PRODUTO</p>
              <a href="#venda">Como funciona</a>
              <a href="#vitrines">Vitrines</a>
              <a href="#plataforma">Plataforma</a>
              <a href="#insights">Inteligência</a>
            </div>
            <div>
              <p className="footer-head mono">COMERCIAL</p>
              <a href="#planos">Planos</a>
              <a href={`${appUrl}/login`}>Entrar</a>
              <a href={`${appUrl}/onboarding`}>Criar loja</a>
            </div>
          </nav>
        </div>
        <div className="wrap footer-bottom mono">
          <span>FASTSHOPPING © 2026</span>
          <span>SUPORTE@FASTSHOPPING.COM.BR</span>
        </div>
      </footer>
    </>
  );
}
