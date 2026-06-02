'use client';

import Link from 'next/link';
import { ShieldOff } from 'lucide-react';

import { FastShoppingBrand } from '@fastshopping/ui';

export default function ForbiddenPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="flex items-center gap-2 mb-6 text-gold text-2xl font-bold uppercase tracking-wider">
        <span>{FastShoppingBrand.logoIcon}</span>
        <span>{FastShoppingBrand.logoText}</span>
      </div>
      <ShieldOff className="h-16 w-16 text-gold mb-4" aria-hidden />
      <h1 className="text-2xl font-bold text-[#F5F5F5] mb-2">Acesso negado</h1>
      <p className="text-[#A0A0A0] mb-6 max-w-md">
        Você não tem permissão para acessar esta página. Entre em contato com o administrador da
        loja se acredita que isso é um erro.
      </p>
      <Link href="/" className="btn-gold inline-flex items-center gap-2">
        Voltar ao Dashboard
      </Link>
    </div>
  );
}
