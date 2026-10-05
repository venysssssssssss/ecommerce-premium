'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Logo } from '@fastshopping/ui';
import { Menu, X } from 'lucide-react';

const LINKS = [
  { href: '#venda', label: 'Como funciona' },
  { href: '#vitrines', label: 'Vitrines' },
  { href: '#relacionamento', label: 'Vender mais' },
  { href: '#plataforma', label: 'Plataforma' },
  { href: '#planos', label: 'Preços' },
];

/** Navegação comprimida: 68px, logo, 5 âncoras, Entrar, CTA verde. */
export function Nav({ appUrl }: { appUrl: string }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const first = sheetRef.current?.querySelector<HTMLElement>('a, button');
    first?.focus();
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  return (
    <header className={`mnav${scrolled ? ' is-scrolled' : ''}`}>
      <div className="mnav-inner">
        <a href="#top" className="mnav-logo" aria-label="FastShopping — início">
          <Logo size="md" />
        </a>
        <nav className="mnav-links" aria-label="Navegação principal">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="mnav-actions">
          <a className="mnav-login" href={`${appUrl}/login`}>
            Entrar
          </a>
          <a className="btn btn-primary btn-sm" href={`${appUrl}/onboarding`}>
            Testar grátis
          </a>
        </div>
        <button
          className="mnav-burger"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="mnav-sheet-wrap" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="mnav-backdrop" aria-label="Fechar menu" onClick={close} />
          <div className="mnav-sheet" ref={sheetRef}>
            <nav aria-label="Navegação móvel">
              {LINKS.map((l, i) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={close}
                  style={{ transitionDelay: `${40 + i * 35}ms` }}
                >
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="mnav-sheet-actions">
              <a className="btn btn-ghost" href={`${appUrl}/login`} onClick={close}>
                Entrar
              </a>
              <a className="btn btn-primary" href={`${appUrl}/onboarding`} onClick={close}>
                Testar grátis por 20 dias
              </a>
            </div>
            <p className="mnav-sheet-note mono">20 dias de Growth · sem cartão</p>
          </div>
        </div>
      )}
    </header>
  );
}
