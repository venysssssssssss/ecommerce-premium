'use client';

import { create } from 'zustand';
import { api, getUserPreferences, updateUserPreferences } from '@/lib/api';

export interface TourStepConfig {
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export type TourId =
  | 'first-access'
  | 'create-product'
  | 'manage-order'
  | 'configure-payment'
  | 'configure-email';

interface TourState {
  activeTour: TourId | null;
  currentStepIdx: number;
  steps: TourStepConfig[];
  isTourVisible: boolean;
  completedTours: string[];
  userId: string | null;
  loading: boolean;
  initUser: (userId: string) => Promise<void>;
  startTour: (tourId: TourId) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  completeTour: () => void;
}

const TOUR_CONFIGS: Record<TourId, TourStepConfig[]> = {
  'first-access': [
    {
      target: '[data-tour="sidebar"]',
      title: 'Menu Principal',
      content: 'Este é o menu principal. Acesse todas as seções do painel aqui.',
      placement: 'right',
    },
    {
      target: '[data-tour="dashboard-metrics"]',
      title: 'Dashboard de Métricas',
      content: 'Aqui você vê métricas da sua loja: receita, pedidos, clientes.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="nav-produtos"]',
      title: 'Gerenciamento de Produtos',
      content: 'Clique em Produtos para adicionar seu catálogo.',
      placement: 'right',
    },
    {
      target: '[data-tour="nav-pedidos"]',
      title: 'Gestão de Pedidos',
      content: 'Gerencie todos os pedidos aqui.',
      placement: 'right',
    },
    {
      target: '[data-tour="nav-configuracoes"]',
      title: 'Configurações do Sistema',
      content: 'Personalize sua loja: pagamento, frete, aparência.',
      placement: 'right',
    },
    {
      target: '[data-tour="command-palette"]',
      title: 'Busca Rápida',
      content: 'Use ⌘K para buscar qualquer coisa rapidamente.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="store-switcher"]',
      title: 'Seletor de Lojas',
      content: 'Se tiver múltiplas lojas, alterne entre elas aqui.',
      placement: 'bottom',
    },
    {
      target: 'body',
      title: 'Tudo Pronto!',
      content: 'Tudo pronto! Explore o painel à vontade. Você pode rever este tour em Configurações.',
      placement: 'top',
    },
  ],
  'create-product': [
    {
      target: '[data-tour="product-form"]',
      title: 'Dados do Produto',
      content: 'Preencha o nome, descrição e categoria do seu produto.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="product-media"]',
      title: 'Imagens',
      content: 'Faça upload de fotos de alta qualidade para atrair clientes.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="product-price"]',
      title: 'Preço de Venda',
      content: 'Defina o preço e verifique os impostos ou descontos configuráveis.',
      placement: 'top',
    },
    {
      target: '[data-tour="product-inventory"]',
      title: 'Controle de Estoque',
      content: 'Gerencie o estoque disponível e configure alertas de estoque baixo.',
      placement: 'top',
    },
    {
      target: '[data-tour="product-submit"]',
      title: 'Publicar Produto',
      content: 'Clique aqui para salvar e publicar o produto na sua vitrine.',
      placement: 'top',
    },
  ],
  'manage-order': [
    {
      target: '[data-tour="orders-list"]',
      title: 'Lista de Pedidos',
      content: 'Visualize e filtre todos os pedidos realizados por data, status ou cliente.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="orders-filters"]',
      title: 'Filtros Rápidos',
      content: 'Filtre por pendente, pago ou cancelado para gerenciar o dia a dia.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="order-row-0"]',
      title: 'Detalhes do Pedido',
      content: 'Clique em um pedido para ver itens, entrega e histórico de pagamentos.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="order-status-update"]',
      title: 'Alterar Status',
      content: 'Atualize o status do pedido à medida que ele for faturado ou despachado.',
      placement: 'left',
    },
  ],
  'configure-payment': [
    {
      target: '[data-tour="payment-pix"]',
      title: 'Configurar PIX',
      content: 'Ative o PIX inserindo sua chave e configure o desconto por este meio de pagamento.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="payment-gateway"]',
      title: 'Cartão & Boleto',
      content: 'Integre o Stripe ou outros gateways de pagamento informando as credenciais.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="payment-test"]',
      title: 'Testar Integração',
      content: 'Valide se a conexão com o provedor está ativa enviando uma transação simulada.',
      placement: 'top',
    },
  ],
  'configure-email': [
    {
      target: '[data-tour="smtp-settings-panel"]',
      title: 'Configurar SMTP',
      content: 'Nesta aba voce conecta o servidor de e-mail da loja para enviar mensagens automaticas com o remetente correto.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="smtp-server"]',
      title: 'Servidor e Porta',
      content: 'Informe o host SMTP e a porta fornecidos pelo seu provedor. A porta mais comum para envio autenticado e 587.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="smtp-credentials"]',
      title: 'Credenciais',
      content: 'Use o usuario SMTP e uma senha de app quando o provedor exigir autenticacao em duas etapas.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="smtp-sender"]',
      title: 'Remetente',
      content: 'Defina o e-mail e o nome que seus clientes vao ver nos pedidos, convites e notificacoes.',
      placement: 'top',
    },
    {
      target: '[data-tour="settings-save-button"]',
      title: 'Salvar Antes de Testar',
      content: 'Salve as alteracoes para gravar as credenciais criptografadas antes de testar a conexao.',
      placement: 'bottom',
    },
    {
      target: '[data-tour="smtp-test-button"]',
      title: 'Testar Conexao',
      content: 'Depois de salvar, valide se o painel consegue se conectar ao SMTP configurado.',
      placement: 'top',
    },
    {
      target: '[data-tour="smtp-template-preview"]',
      title: 'Preview',
      content: 'Use o preview para conferir o remetente e a aparencia basica dos e-mails automaticos.',
      placement: 'top',
    },
  ],
};

export const useTourStore = create<TourState>((set, get) => ({
  activeTour: null,
  currentStepIdx: 0,
  steps: [],
  isTourVisible: false,
  completedTours: [],
  userId: null,
  loading: false,

  initUser: async (userId: string) => {
    set({ userId, loading: true });
    // Local storage cache fallback
    const local = localStorage.getItem('fastshopping_tours_completed');
    let completed: string[] = local ? JSON.parse(local) : [];

    try {
      const res = await getUserPreferences(userId);
      if (res.data && res.data.completedTours) {
        completed = res.data.completedTours;
        localStorage.setItem('fastshopping_tours_completed', JSON.stringify(completed));
      }
    } catch (e) {
      console.warn('Failed to load user preferences', e);
    }
    set({ completedTours: completed, loading: false });
  },

  startTour: (tourId: TourId) => {
    const { completedTours } = get();
    // Don't auto start if already completed (though manual re-trigger bypasses this)
    const steps = TOUR_CONFIGS[tourId] || [];
    if (steps.length === 0) return;

    set({
      activeTour: tourId,
      currentStepIdx: 0,
      steps,
      isTourVisible: true,
    });
  },

  nextStep: () => {
    const { currentStepIdx, steps } = get();
    if (currentStepIdx < steps.length - 1) {
      set({ currentStepIdx: currentStepIdx + 1 });
    } else {
      get().completeTour();
    }
  },

  prevStep: () => {
    const { currentStepIdx } = get();
    if (currentStepIdx > 0) {
      set({ currentStepIdx: currentStepIdx - 1 });
    }
  },

  skipTour: () => {
    get().completeTour();
  },

  completeTour: async () => {
    const { activeTour, completedTours, userId } = get();
    if (!activeTour) return;

    const newCompleted = [...new Set([...completedTours, activeTour])];
    set({
      completedTours: newCompleted,
      activeTour: null,
      currentStepIdx: 0,
      steps: [],
      isTourVisible: false,
    });

    localStorage.setItem('fastshopping_tours_completed', JSON.stringify(newCompleted));

    if (userId) {
      try {
        await updateUserPreferences(userId, { completedTours: newCompleted });
      } catch (e) {
        console.warn('Failed to save user preferences on server', e);
      }
    }
  },
}));

export function useTour() {
  const store = useTourStore();
  return {
    activeTour: store.activeTour,
    currentStep: store.steps[store.currentStepIdx] || null,
    currentStepIdx: store.currentStepIdx,
    totalSteps: store.steps.length,
    isTourVisible: store.isTourVisible,
    completedTours: store.completedTours,
    startTour: store.startTour,
    nextStep: store.nextStep,
    prevStep: store.prevStep,
    skipTour: store.skipTour,
    completeTour: store.completeTour,
    initUser: store.initUser,
    loading: store.loading,
  };
}
