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
    <div className="fixed bottom-6 left-6 right-6 md:left-auto md:right-6 md:max-w-md bg-[#0F0F0F]/90 backdrop-blur-md border border-[#2E2E2E] p-5 rounded-2xl shadow-2xl z-50 animate-in slide-in-from-bottom duration-300">
      <div className="flex items-start gap-3 mb-3">
        <div className="p-2 bg-gold/10 rounded-xl">
          <ShieldAlert className="h-5 w-5 text-gold" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-premium-text">Controle de Privacidade (LGPD)</h4>
          <p className="text-xs text-premium-muted mt-1 leading-relaxed">
            Utilizamos cookies para otimizar sua experiência e personalizar anúncios de acordo com nossa política de dados.
          </p>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="text-premium-muted hover:text-premium-text p-1 transition-colors"
          aria-label="Fechar consentimento"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {showPreferences ? (
        <div className="space-y-2 mb-4 border-t border-b border-[#2E2E2E] py-3 my-3">
          <div className="flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-premium-text block">Cookies Necessários</span>
              <span className="text-premium-muted text-[10px]">Essenciais para o funcionamento da plataforma.</span>
            </div>
            <span className="text-gold font-semibold text-[10px] bg-gold/10 px-2 py-0.5 rounded-md">Obrigatório</span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-premium-text block">Analytics & Métricas</span>
              <span className="text-premium-muted text-[10px]">Ajudam-nos a entender como os clientes navegam.</span>
            </div>
            <input
              type="checkbox"
              checked={preferences.analytics}
              onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
              className="accent-gold h-4 w-4 rounded border-[#2E2E2E] bg-black text-gold focus:ring-gold"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-premium-text block">Marketing & Pixel</span>
              <span className="text-premium-muted text-[10px]">Usados para personalizar campanhas e anúncios.</span>
            </div>
            <input
              type="checkbox"
              checked={preferences.marketing}
              onChange={(e) => setPreferences({ ...preferences, marketing: e.target.checked })}
              className="accent-gold h-4 w-4 rounded border-[#2E2E2E] bg-black text-gold focus:ring-gold"
            />
          </div>
        </div>
      ) : null}

      <div className="flex gap-2 justify-end mt-4 text-xs">
        {showPreferences ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowPreferences(false)}
            >
              Voltar
            </Button>
            <Button
              size="sm"
              onClick={handleSavePreferences}
            >
              Salvar Preferências
            </Button>
          </>
        ) : (
          <>
            <button
              onClick={() => setShowPreferences(true)}
              className="text-xs text-premium-muted hover:text-gold transition-colors font-medium px-2"
            >
              Opções
            </button>
            <Button
              variant="secondary"
              size="sm"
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
