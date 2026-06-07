import type { LucideIcon } from 'lucide-react';
import { Store, Palette, Sparkles, Package, Rocket } from 'lucide-react';
import type { StorefrontTemplate } from '@/lib/api';

export const STEPS: { key: StepKey; label: string; icon: LucideIcon }[] = [
  { key: 'store', label: 'Dados da loja', icon: Store },
  { key: 'template', label: 'Template', icon: Palette },
  { key: 'theme', label: 'Tema', icon: Sparkles },
  { key: 'products', label: 'Produtos', icon: Package },
  { key: 'golive', label: 'Go live', icon: Rocket },
];

export type StepKey = 'store' | 'template' | 'theme' | 'products' | 'golive';

/** Persisted onboarding form state (mirrored to localStorage + server). */
export interface OnboardingData {
  storeName: string;
  document: string;
  phone: string;
  cep: string;
  address: string;
  logoUrl: string;
  selectedTemplate: StorefrontTemplate;
  accentColor: string;
  wordmark: string;
  storefrontMode: 'light' | 'dark';
  addedProducts: string[];
}

export const EMPTY_DATA: OnboardingData = {
  storeName: '',
  document: '',
  phone: '',
  cep: '',
  address: '',
  logoUrl: '',
  selectedTemplate: 'hangar',
  accentColor: '#00E599',
  wordmark: '',
  storefrontMode: 'light',
  addedProducts: [],
};
