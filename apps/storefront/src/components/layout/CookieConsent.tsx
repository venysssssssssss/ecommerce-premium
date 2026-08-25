'use client';

import { useState, useEffect } from 'react';
import { X, ShieldAlert, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CookieConsent() {
  const [isOpen, setIsOpen] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [preferences, setPreferences] = useState({
    essential: true, // Always true
    analytics: true,
    marketing: true,
  });

  useEffect(() => {
    const consent = localStorage.getItem('lgpd_cookie_consent');
    if (!consent) {
      // Delay display slightly for smoother entrance
      const timer = setTimeout(() => setIsOpen(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAcceptAll = () => {
    const consentData = { essential: true, analytics: true, marketing: true };
    localStorage.setItem('lgpd_cookie_consent', JSON.stringify(consentData));
    setIsOpen(false);
  };

  const handleSavePreferences = () => {
    localStorage.setItem('lgpd_cookie_consent', JSON.stringify(preferences));
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed bottom-6 left-6 right-6 md:left-auto md:right-6 md:max-w-md bg-card/95 backdrop-blur-md border border-hair p-5 rounded-theme shadow-premium z-50 animate-in slide-in-from-bottom duration-300"
      style={{ marginBottom: 'calc(var(--safe-b) + 0px)' }}
      role="status"
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="p-2 bg-accent/10 rounded-theme">
          <ShieldAlert className="h-5 w-5 text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-ink">Controle de Privacidade (LGPD)</h4>
          <p className="text-xs text-ink-2 mt-1 leading-relaxed">
            Utilizamos cookies para otimizar sua experiência e personalizar anúncios de acordo com nossa política de dados.
          </p>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="text-ink-2 hover:text-ink p-2.5 -m-2 transition-colors"
          aria-label="Fechar consentimento"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {showPreferences ? (
        <div className="space-y-2 mb-4 border-t border-b border-hair py-3 my-3">
          <div className="flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-ink block">Cookies Necessários</span>
              <span className="text-ink-2 text-[10px]">Essenciais para o funcionamento da plataforma.</span>
            </div>
            <span className="text-accent font-semibold text-[10px] bg-accent/10 px-2 py-0.5 rounded-theme font-mono uppercase">Obrigatório</span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label htmlFor="cookie-analytics" className="flex-1 cursor-pointer pr-3">
              <span className="font-semibold text-ink block">Analytics & Métricas</span>
              <span className="text-ink-2 text-[10px]">Ajudam-nos a entender como os clientes navegam.</span>
            </label>
            <input
              id="cookie-analytics"
              type="checkbox"
              checked={preferences.analytics}
              onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
              className="accent-accent h-5 w-5 rounded border-hair-strong text-accent focus:ring-accent p-2.5 -m-2.5 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <label htmlFor="cookie-marketing" className="flex-1 cursor-pointer pr-3">
              <span className="font-semibold text-ink block">Marketing & Pixel</span>
              <span className="text-ink-2 text-[10px]">Usados para personalizar campanhas e anúncios.</span>
            </label>
            <input
              id="cookie-marketing"
              type="checkbox"
              checked={preferences.marketing}
              onChange={(e) => setPreferences({ ...preferences, marketing: e.target.checked })}
              className="accent-accent h-5 w-5 rounded border-hair-strong text-accent focus:ring-accent p-2.5 -m-2.5 cursor-pointer"
            />
          </div>
        </div>
      ) : null}

      <div className="flex gap-2 justify-end mt-4 text-xs">
        {showPreferences ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="font-mono text-[10px]"
              onClick={() => setShowPreferences(false)}
            >
              Voltar
            </Button>
            <Button
              size="sm"
              className="font-mono text-[10px]"
              onClick={handleSavePreferences}
            >
              Salvar Preferências
            </Button>
          </>
        ) : (
          <>
            <button
              onClick={() => setShowPreferences(true)}
              className="text-xs text-ink-2 hover:text-accent transition-colors font-medium px-2 font-mono uppercase"
            >
              Opções
            </button>
            <Button
              variant="ghost"
              size="sm"
              className="font-mono text-[10px]"
              onClick={handleAcceptAll}
            >
              Aceitar Todos
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
