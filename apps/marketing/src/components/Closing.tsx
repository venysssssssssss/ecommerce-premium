import { ArrowRight } from 'lucide-react';
import { Logo } from '@fastshopping/ui';

export function Closing({ appUrl }: { appUrl: string }) {
  return (
    <>
      <section className="closing" data-scene="final">
        <div className="wrap closing-inner">
          <p className="eyebrow-dark mono">PRONTO PARA DECIDIR?</p>
          <h2 className="closing-title">
            Menos relatório.
            <br />
            <span>Mais decisão.</span>
          </h2>
          <p className="closing-sub">
            Sua operação já gera sinais. Comece a agir sobre eles hoje — 20 dias de Growth, grátis.
          </p>
          <a className="btn btn-primary btn-lg" href={`${appUrl}/onboarding`}>
            Começar agora <ArrowRight size={17} aria-hidden="true" />
          </a>
          <p className="closing-note mono">SEM CARTÃO · CANCELE QUANDO QUISER</p>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap footer-inner">
          <div className="footer-brand">
            <Logo size="md" />
            <p className="footer-tag">O sistema operacional do lucro para e-commerces.</p>
          </div>
          <nav className="footer-nav" aria-label="Rodapé">
            <div>
              <p className="footer-head mono">PRODUTO</p>
              <a href="#como">Como funciona</a>
              <a href="#insights">Insights</a>
              <a href="#plataforma">Plataforma</a>
              <a href="#vitrines">Vitrines</a>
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
