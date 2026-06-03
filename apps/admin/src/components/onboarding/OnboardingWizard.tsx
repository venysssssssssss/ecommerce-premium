'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Store, Upload, CreditCard, Package, CheckCircle2, ArrowRight, ArrowLeft, X, Loader2, Sparkles,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const STEPS: OnboardingStep[] = [
  { id: 'store', title: 'Dados da Loja', description: 'Nome, descrição e informações básicas', icon: <Store className="h-6 w-6" /> },
  { id: 'logo', title: 'Identidade Visual', description: 'Logo e cores da sua marca', icon: <Upload className="h-6 w-6" /> },
  { id: 'payment', title: 'Pagamento', description: 'Configure Pix e métodos de pagamento', icon: <CreditCard className="h-6 w-6" /> },
  { id: 'product', title: 'Primeiro Produto', description: 'Cadastre um produto para começar', icon: <Package className="h-6 w-6" /> },
];

const STORAGE_KEY = 'thuram-onboarding-dismissed';

export function OnboardingWizard() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const toast = useToast();
  const qc = useQueryClient();

  const [storeForm, setStoreForm] = useState({
    name: '', description: '', email: '', phone: '',
  });
  const [pixKey, setPixKey] = useState('');
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');

  // Check if first visit
  useEffect(() => {
    const dismissed = localStorage.getItem(STORAGE_KEY);
    if (!dismissed) {
      setOpen(true);
    }
  }, []);

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, 'true');
    setOpen(false);
  }

  const saveSettingsMutation = useMutation({
    mutationFn: (data: any) => api.patch('/admin/settings', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
      toast.success('Configurações salvas!');
    },
    onError: () => toast.error('Erro ao salvar'),
  });

  const createProductMutation = useMutation({
    mutationFn: (data: any) => api.post('/admin/products', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Produto criado com sucesso!');
    },
    onError: () => toast.error('Erro ao criar produto'),
  });

  function handleNext() {
    if (step === 0 && storeForm.name) {
      saveSettingsMutation.mutate({
        store_name: storeForm.name,
        store_description: storeForm.description,
        store_email: storeForm.email,
        store_phone: storeForm.phone,
      });
    }
    if (step === 2 && pixKey) {
      saveSettingsMutation.mutate({ pix_key: pixKey });
    }
    if (step === 3 && productName && productPrice) {
      createProductMutation.mutate({
        name: productName,
        status: 'draft',
        variants: [{ name: 'Padrão', price: parseFloat(productPrice), sku: productName.toLowerCase().replace(/\s/g, '-') }],
      });
    }
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      dismiss();
      toast.success('Parabéns! Sua loja está pronta para receber pedidos 🎉');
    }
  }

  if (!open) return null;

  const currentStep = STEPS[step];
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div
      className="fixed inset-0 bg-ink-950/28 backdrop-blur-sm flex items-center justify-center z-[150] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Assistente de configuração inicial"
    >
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
        {/* Progress bar */}
        <div className="h-1 bg-ink-200">
          <div
            className="h-full bg-gradient-to-r from-[#00875C] to-[#00E599] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-ink-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 rounded-xl text-green-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Bem-vindo à FastShopping!</h2>
              <p className="text-xs text-ink-400">Passo {step + 1} de {STEPS.length}</p>
            </div>
          </div>
          <button
            onClick={dismiss}
            className="p-1 text-ink-400 hover:text-ink-950 transition-colors"
            aria-label="Pular configuração"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center gap-2 px-6 py-3 overflow-x-auto">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2 shrink-0">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                i < step ? 'bg-green-500/20 text-green-700' :
                i === step ? 'bg-green-100 text-green-700' :
                'bg-ink-200 text-ink-400'
              }`}>
                {i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div className={`w-6 h-0.5 ${i < step ? 'bg-green-200' : 'bg-ink-200'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-green-50 rounded-xl text-green-700">
              {currentStep.icon}
            </div>
            <div>
              <h3 className="font-semibold">{currentStep.title}</h3>
              <p className="text-xs text-ink-400">{currentStep.description}</p>
            </div>
          </div>

          {/* Step 1: Store info */}
          {step === 0 && (
            <div className="space-y-3">
              <div>
                <label htmlFor="store-name" className="block text-xs text-ink-500 mb-1">Nome da Loja *</label>
                <input
                  id="store-name"
                  className="input-admin w-full"
                  placeholder="FastShopping"
                  value={storeForm.name}
                  onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="store-desc" className="block text-xs text-ink-500 mb-1">Descrição</label>
                <textarea
                  id="store-desc"
                  className="input-admin w-full h-16"
                  placeholder="Descreva sua loja em uma frase..."
                  value={storeForm.description}
                  onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="store-email" className="block text-xs text-ink-500 mb-1">Email</label>
                  <input
                    id="store-email"
                    type="email"
                    className="input-admin w-full"
                    placeholder="loja@fastshopping.com.br"
                    value={storeForm.email}
                    onChange={(e) => setStoreForm({ ...storeForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="store-phone" className="block text-xs text-ink-500 mb-1">Telefone</label>
                  <input
                    id="store-phone"
                    className="input-admin w-full"
                    placeholder="(11) 99999-0000"
                    value={storeForm.phone}
                    onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Logo/branding */}
          {step === 1 && (
            <div className="text-center py-6">
              <div className="upload-zone mx-auto max-w-xs">
                <Upload className="h-8 w-8 mx-auto mb-2 text-ink-400" />
                <p className="text-sm text-ink-500">Arraste o logo da loja aqui</p>
                <p className="text-xs text-ink-400 mt-1">PNG, JPG até 2MB</p>
              </div>
              <p className="text-xs text-ink-400 mt-4">
                Você pode pular e configurar depois em Configurações → Loja
              </p>
            </div>
          )}

          {/* Step 3: Payment */}
          {step === 2 && (
            <div className="space-y-3">
              <div>
                <label htmlFor="pix-key" className="block text-xs text-ink-500 mb-1">Chave Pix</label>
                <input
                  id="pix-key"
                  className="input-admin w-full"
                  placeholder="email, CPF/CNPJ ou chave aleatória"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                />
              </div>
              <p className="text-xs text-ink-400">
                Mais métodos de pagamento podem ser configurados em Configurações → Pagamentos
              </p>
            </div>
          )}

          {/* Step 4: First product */}
          {step === 3 && (
            <div className="space-y-3">
              <div>
                <label htmlFor="product-name" className="block text-xs text-ink-500 mb-1">Nome do Produto *</label>
                <input
                  id="product-name"
                  className="input-admin w-full"
                  placeholder="iPhone 15 Pro Max"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="product-price" className="block text-xs text-ink-500 mb-1">Preço (R$) *</label>
                <input
                  id="product-price"
                  type="number"
                  className="input-admin w-full"
                  placeholder="7999.00"
                  value={productPrice}
                  onChange={(e) => setProductPrice(e.target.value)}
                  min={0}
                  step="0.01"
                />
              </div>
              <p className="text-xs text-ink-400">
                O produto será criado como rascunho. Você pode editá-lo depois.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-ink-200">
          {step > 0 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="flex items-center gap-1 text-sm text-ink-500 hover:text-ink-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" /> Voltar
            </button>
          ) : (
            <button
              onClick={dismiss}
              className="text-sm text-ink-400 hover:text-ink-500 transition-colors"
            >
              Pular configuração
            </button>
          )}
          <button
            onClick={handleNext}
            disabled={saveSettingsMutation.isPending || createProductMutation.isPending}
            className="flex items-center gap-2 px-5 py-2 bg-accent text-ink-950 rounded-xl text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
          >
            {(saveSettingsMutation.isPending || createProductMutation.isPending) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            {step === STEPS.length - 1 ? 'Concluir!' : 'Próximo'}
            {step < STEPS.length - 1 && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
