'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Store,
  Truck,
  CreditCard,
  QrCode,
  Banknote,
  CheckCircle,
} from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import type {
  ApiResponse,
  Cart,
  CheckoutCompleteResponse,
  CustomerInfo,
  ShippingInfo,
} from '@thuram/types';

export default function CheckoutPage({
  params,
}: {
  params: { cartId: string };
}) {
  const router = useRouter();
  const { clearCart } = useCartStore();
  const [step, setStep] = useState<'details' | 'payment' | 'done'>('details');
  const [customer, setCustomer] = useState<CustomerInfo>({
    name: '',
    email: '',
    phone: '',
  });
  const [shipping, setShipping] = useState<ShippingInfo>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    method: 'store_pickup' as any,
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
    zip_code: '',
    recipient_name: '',
    recipient_phone: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<string>('pix');
  const [orderResult, setOrderResult] = useState<CheckoutCompleteResponse | null>(null);

  // Fetch cart
  const { data, isLoading } = useQuery<ApiResponse<Cart>>({
    queryKey: ['cart', params.cartId],
    queryFn: () => api.get(`/cart/${params.cartId}`),
    enabled: !!params.cartId,
  });

  const cart = data?.data;

  // Complete checkout
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ data: CheckoutCompleteResponse }>(
        `/checkout/${params.cartId}/complete`,
        { method: paymentMethod }
      );
    },
    onSuccess: (res: any) => {
      if (res.data) {
        setOrderResult(res.data);
        setStep('done');
        clearCart();
      }
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 animate-pulse space-y-4">
        <div className="h-8 bg-surface rounded w-1/3" />
        <div className="h-64 bg-surface rounded-2xl" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <h2 className="text-xl font-bold mb-4">Carrinho vazio ou expirado</h2>
        <Link href="/produtos">
          <Button>Ver Produtos</Button>
        </Link>
      </div>
    );
  }

  // ============================================================
  // Confirmation Screen
  // ============================================================
  if (step === 'done' && orderResult) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center">
        <CheckCircle className="h-16 w-16 text-success mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-2">Pedido Confirmado!</h1>
        <p className="text-premium-muted mb-6">
          Seu pedido <strong className="text-gold">{orderResult.order_number}</strong> foi
          registrado com sucesso.
        </p>

        {orderResult.payment_method === 'pix' && orderResult.pix_code && (
          <div className="card-premium p-6 mb-6 text-left">
            <h3 className="font-semibold text-premium-text mb-2">Pagamento via PIX</h3>
            <p className="text-sm text-premium-muted mb-3">
              Copie o código PIX abaixo ou escaneie o QR Code:
            </p>
            <div className="bg-surface rounded-xl p-4 mb-3">
              <code className="text-xs text-premium-muted break-all">
                {orderResult.pix_code}
              </code>
            </div>
            <div className="aspect-square w-40 mx-auto bg-white rounded-xl flex items-center justify-center mb-3">
              <QrCode className="h-24 w-24 text-surface-black" />
            </div>
            <Button variant="secondary" size="sm" className="w-full" onClick={() => {
              navigator.clipboard.writeText(orderResult.pix_code || '');
            }}>
              Copiar Código PIX
            </Button>
          </div>
        )}

        <div className="flex gap-3 justify-center">
          <Link href={`/pedido/${orderResult.order_id}`}>
            <Button variant="secondary">Acompanhar Pedido</Button>
          </Link>
          <Link href="/produtos">
            <Button>Continuar Comprando</Button>
          </Link>
        </div>
      </div>
    );
  }

  // ============================================================
  // Checkout Form
  // ============================================================
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link href={`/carrinho?id=${params.cartId}`} className="inline-flex items-center gap-1 text-sm text-premium-muted hover:text-gold mb-6 transition-colors">
        <ArrowLeft className="h-4 w-4" />
        Voltar ao carrinho
      </Link>

      <h1 className="text-2xl font-bold mb-6">Finalizar Pedido</h1>

      {/* Order Summary */}
      <div className="card-premium p-4 mb-6">
        <h3 className="font-semibold text-sm mb-3">Resumo do Pedido</h3>
        {cart.items.map((item) => (
          <div key={item.id} className="flex justify-between text-sm py-1">
            <span className="text-premium-muted">
              {item.product_name} x{item.quantity}
            </span>
            <span className="text-premium-text">
              R$ {item.total_price.toFixed(2)}
            </span>
          </div>
        ))}
        <div className="border-t border-border pt-2 mt-2 flex justify-between">
          <span className="font-bold">Total</span>
          <span className="font-bold text-gold">R$ {cart.total.toFixed(2)}</span>
        </div>
      </div>

      {step === 'details' ? (
        <>
          {/* Customer Info */}
          <div className="card-premium p-6 mb-6">
            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-gold" />
              Dados do Cliente
            </h3>
            <div className="space-y-3">
              <input
                placeholder="Nome completo"
                className="input-premium w-full"
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
              />
              <input
                placeholder="E-mail"
                type="email"
                className="input-premium w-full"
                value={customer.email}
                onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
              />
              <input
                placeholder="Telefone / WhatsApp"
                className="input-premium w-full"
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
              />
            </div>
          </div>

          {/* Shipping */}
          <div className="card-premium p-6 mb-6">
            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <Truck className="h-5 w-5 text-gold" />
              Entrega ou Retirada
            </h3>
            <div className="flex gap-3 mb-4">
              {[
                { value: 'store_pickup' as const, label: 'Retirar na Loja', icon: Store },
                { value: 'delivery' as const, label: 'Entrega', icon: Truck },
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setShipping({ method: opt.value as any, street: '', number: '', complement: '', neighborhood: '', city: '', state: '', zip_code: '', recipient_name: '', recipient_phone: '' })}
                  className={`flex-1 p-4 rounded-xl border text-sm font-medium text-center transition-all ${
                    shipping.method === opt.value
                      ? 'border-gold bg-gold/10 text-gold'
                      : 'border-border text-premium-muted hover:border-gold/50'
                  }`}
                >
                  <opt.icon className="h-6 w-6 mx-auto mb-1" />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <Link href={`/carrinho?id=${params.cartId}`}>
              <Button variant="secondary">Voltar</Button>
            </Link>
            <Button
              className="flex-1"
              onClick={() => setStep('payment')}
              disabled={!customer.name || !customer.phone}
            >
              Continuar para Pagamento
            </Button>
          </div>
        </>
      ) : (
        /* Payment Step */
        <>
          <div className="card-premium p-6 mb-6">
            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-gold" />
              Método de Pagamento
            </h3>
            <div className="space-y-3">
              {[
                { value: 'pix', label: 'PIX', icon: QrCode },
                { value: 'pickup_payment', label: 'Pagar na Retirada', icon: Banknote },
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setPaymentMethod(opt.value)}
                  className={`w-full p-4 rounded-xl border text-left flex items-center gap-3 transition-all ${
                    paymentMethod === opt.value
                      ? 'border-gold bg-gold/10'
                      : 'border-border hover:border-gold/50'
                  }`}
                >
                  <opt.icon className={`h-5 w-5 ${paymentMethod === opt.value ? 'text-gold' : 'text-premium-muted'}`} />
                  <span className={`font-medium ${paymentMethod === opt.value ? 'text-gold' : 'text-premium-text'}`}>
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep('details')}>
              Voltar
            </Button>
            <Button
              className="flex-1"
              onClick={() => checkoutMutation.mutate()}
              disabled={checkoutMutation.isPending}
            >
              {checkoutMutation.isPending ? 'Processando...' : `Pagar R$ ${cart.total.toFixed(2)}`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
