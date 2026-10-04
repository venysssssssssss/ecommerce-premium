'use client';

import { useState, useEffect, forwardRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Truck,
  Store,
  CreditCard,
  QrCode,
  Banknote,
  CheckCircle,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';
import { friendlyCommerceError } from '@/lib/friendly-errors';
import type {
  ApiResponse,
  Cart,
  CheckoutCompleteResponse,
  ShippingOption,
} from '@fastshopping/types';

// ---- CPF/CNPJ Validation Helpers ----

function validateCPF(cpf: string) {
  const clean = cpf.replace(/\D/g, '');
  if (clean.length !== 11 || /^(\d)\1{10}$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(clean[i]) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(clean[i]) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean[10])) return false;
  return true;
}

function validateCNPJ(cnpj: string) {
  const clean = cnpj.replace(/\D/g, '');
  if (clean.length !== 14 || /^(\d)\1{13}$/.test(clean)) return false;
  let size = clean.length - 2;
  let numbers = clean.substring(0, size);
  const digits = clean.substring(size);
  let sum = 0;
  let pos = size - 7;
  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers[size - i]) * pos--;
    if (pos < 2) pos = 9;
  }
  let results = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (results !== parseInt(digits[0])) return false;
  size = size + 1;
  numbers = clean.substring(0, size);
  sum = 0;
  pos = size - 7;
  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers[size - i]) * pos--;
    if (pos < 2) pos = 9;
  }
  results = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (results !== parseInt(digits[1])) return false;
  return true;
}

function validateDocument(value: string) {
  const clean = value.replace(/\D/g, '');
  if (clean.length === 11) return validateCPF(clean);
  if (clean.length === 14) return validateCNPJ(clean);
  return false;
}

function formatDocument(value: string) {
  const clean = value.replace(/\D/g, '');
  if (clean.length <= 11) {
    return clean
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return clean
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
    .substring(0, 18);
}

// ---- Zod Schemas ----

const customerSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('E-mail inválido').optional().or(z.literal('')),
  phone: z
    .string()
    .min(10, 'Telefone deve ter pelo menos 10 dígitos')
    .max(15, 'Telefone muito longo'),
  whatsapp_opt_in: z.boolean().default(false),
  document: z.string().refine((val) => validateDocument(val), {
    message: 'CPF ou CNPJ inválido',
  }),
});

const shippingSchema = z.object({
  method: z.enum(['store_pickup', 'delivery', 'local_delivery']),
  street: z.string().optional(),
  number: z.string().optional(),
  complement: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip_code: z.string().optional(),
  recipient_name: z.string().optional(),
  recipient_phone: z.string().optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;
type ShippingFormData = z.infer<typeof shippingSchema>;

// Conditional validation: if delivery, address fields are required
function buildShippingSchema(method: string) {
  if (method === 'delivery') {
    return shippingSchema.extend({
      street: z.string().min(3, 'Rua é obrigatória'),
      number: z.string().min(1, 'Número é obrigatório'),
      neighborhood: z.string().min(2, 'Bairro é obrigatório'),
      city: z.string().min(2, 'Cidade é obrigatória'),
      state: z.string().length(2, 'UF deve ter 2 letras'),
      zip_code: z.string().min(8, 'CEP é obrigatório'),
    });
  }
  return shippingSchema;
}

// ---- Input component ----

const FormField = forwardRef<
  HTMLInputElement,
  {
    id: string;
    label: string;
    error?: string;
  } & React.InputHTMLAttributes<HTMLInputElement>
>(function FormField({ id, label, error, ...inputProps }, ref) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block micro text-ink-2 mb-1.5"
      >
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        className={`input-editorial w-full ${error ? 'border-alert/50 focus:border-alert' : ''}`}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-alert mt-1 font-mono">
          {error}
        </p>
      )}
    </div>
  );
});

// ---- Page component ----

export default function CheckoutPage({
  params,
}: {
  params: { cartId: string };
}) {
  const router = useRouter();
  const { clearCart } = useCartStore();
  const [step, setStep] = useState<'details' | 'payment' | 'done'>('details');
  const [paymentMethod, setPaymentMethod] = useState<string>('pix');
  const [orderResult, setOrderResult] = useState<CheckoutCompleteResponse | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [checkoutIdempotencyKey] = useState(() => {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return `${params.cartId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  });

  // Customer form
  const customerForm = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: '', email: '', phone: '', whatsapp_opt_in: false, document: '' },
  });

  // Shipping form
  const [shippingMethod, setShippingMethod] = useState<'store_pickup' | 'delivery'>('store_pickup');
  const shippingForm = useForm<ShippingFormData>({
    resolver: zodResolver(buildShippingSchema(shippingMethod)),
    defaultValues: {
      method: 'store_pickup',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zip_code: '',
      recipient_name: '',
      recipient_phone: '',
    },
  });

  const zipCodeVal = shippingForm.watch('zip_code');

  const queryClient = useQueryClient();
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [freightLoading, setFreightLoading] = useState(false);
  const [freightError, setFreightError] = useState('');

  // Server-side freight quote: persists cost + prazo on the cart and updates totals.
  const fetchFreight = async (service?: string) => {
    const cleanCep = (zipCodeVal || '').replace(/\D/g, '');
    if (cleanCep.length !== 8) return;
    setFreightLoading(true);
    setFreightError('');
    try {
      const res = await api.post<ApiResponse<Cart>>(`/cart/${params.cartId}/shipping`, {
        zip_code: cleanCep,
        ...(service ? { service } : {}),
      });
      const updated = res.data;
      setShippingOptions(updated.shipping_options || []);
      setSelectedService(updated.shipping_service || null);
      // Reflect new shipping_cost/total in the cached cart.
      queryClient.setQueryData<ApiResponse<Cart>>(['cart', params.cartId], (prev) =>
        prev ? { ...prev, data: { ...prev.data, ...updated } } : prev,
      );
    } catch {
      setFreightError('Não foi possível calcular o frete para este CEP.');
      setShippingOptions([]);
    } finally {
      setFreightLoading(false);
    }
  };

  useEffect(() => {
    const cleanCep = (zipCodeVal || '').replace(/\D/g, '');
    if (cleanCep.length === 8) {
      const fetchAddress = async () => {
        try {
          const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
          const data = await res.json();
          if (!data.erro) {
            shippingForm.setValue('street', data.logradouro || '', { shouldValidate: true });
            shippingForm.setValue('neighborhood', data.bairro || '', { shouldValidate: true });
            shippingForm.setValue('city', data.localidade || '', { shouldValidate: true });
            shippingForm.setValue('state', data.uf || '', { shouldValidate: true });
          }
        } catch (err) {
          console.error('Erro ao buscar CEP', err);
        }
      };
      fetchAddress();
      if (shippingMethod === 'delivery') {
        void fetchFreight();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zipCodeVal, shippingMethod]);

  const handleShippingMethodChange = (method: 'store_pickup' | 'delivery') => {
    setShippingMethod(method);
    setShippingOptions([]);
    setSelectedService(null);
    setFreightError('');
    shippingForm.reset({
      method,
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
  };

  // Fetch cart
  const { data, isLoading } = useQuery<ApiResponse<Cart>>({
    queryKey: ['cart', params.cartId],
    queryFn: () => api.get(`/cart/${params.cartId}`),
    enabled: !!params.cartId,
  });

  const cart = data?.data;

  // Reload recovery: if the cart is gone (already completed) but we saved the
  // confirmation for THIS cart, restore it instead of dead-ending the buyer
  // who came back from the bank app without the Pix code.
  useEffect(() => {
    if (isLoading || step === 'done') return;
    if (cart && cart.items.length > 0) return;
    try {
      const raw = sessionStorage.getItem('fastshopping-last-order');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { cartId?: string; order?: CheckoutCompleteResponse };
      if (parsed.cartId === params.cartId && parsed.order) {
        setOrderResult(parsed.order);
        setStep('done');
      }
    } catch {
      /* malformed storage — ignore */
    }
  }, [isLoading, cart, step, params.cartId]);

  // Step 1: Start checkout (sends customer + shipping info)
  const startCheckoutMutation = useMutation({
    mutationFn: async () => {
      const customer = customerForm.getValues();
      const shipping = shippingForm.getValues();
      return api.post(`/checkout/${params.cartId}/start`, {
        customer,
        shipping,
      });
    },
    onSuccess: () => {
      setStartError(null);
      setStep('payment');
    },
    onError: (err: Error) => {
      setStartError(
        friendlyCommerceError(
          err.message,
          'Não conseguimos salvar seus dados de entrega. Confira as informações e tente novamente.',
        ),
      );
    },
  });

  // Step 2: Complete checkout (sends payment method)
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ data: CheckoutCompleteResponse }>(
        `/checkout/${params.cartId}/complete`,
        { method: paymentMethod },
        { headers: { 'Idempotency-Key': checkoutIdempotencyKey } }
      );
    },
    onSuccess: (res: any) => {
      if (res.data) {
        clearCart();
        // Card/Stripe returns a hosted checkout URL — redirect the buyer there.
        if (res.data.redirect_url) {
          window.location.href = res.data.redirect_url;
          return;
        }
        setOrderResult(res.data);
        setStep('done');
        // Persist the order so the Pix code/QR survive a reload or a jump to
        // the bank app (the cart is gone server-side at this point).
        try {
          sessionStorage.setItem(
            'fastshopping-last-order',
            JSON.stringify({ cartId: params.cartId, order: res.data, savedAt: Date.now() })
          );
        } catch {
          /* storage unavailable — confirmation still renders in-memory */
        }
      }
    },
  });

  const handleContinueToPayment = async () => {
    const customerValid = await customerForm.trigger();
    const shippingSchema = buildShippingSchema(shippingMethod);
    const shippingResult = shippingSchema.safeParse(shippingForm.getValues());

    if (!shippingResult.success) {
      // Map zod errors to react-hook-form error format
      shippingResult.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof ShippingFormData;
        shippingForm.setError(field, { message: issue.message });
      });
      return;
    }

    if (customerValid) {
      startCheckoutMutation.mutate();
    }
  };

  useEffect(() => {
    if (!orderResult?.expires_at) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [orderResult?.expires_at]);

  const formatPixCountdown = (expiresAt?: string | null) => {
    if (!expiresAt) return null;
    const remainingMs = new Date(expiresAt).getTime() - now;
    if (remainingMs <= 0) return 'expirado';
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const pixCountdown = formatPixCountdown(orderResult?.expires_at);
  const [pixCopied, setPixCopied] = useState(false);
  const checkoutErrorMessage = checkoutMutation.isError
    ? friendlyCommerceError(
        (checkoutMutation.error as Error)?.message,
        'Não conseguimos concluir o pagamento agora. Tente novamente sem atualizar a página.',
      )
    : '';

  if (isLoading) {
    return (
      <div className="wrap py-8 animate-pulse space-y-6 min-h-[980px]">
        <div className="h-11 bg-paper-2 rounded-theme w-40" />
        <div className="h-8 bg-paper-2 rounded-theme w-64" />
        <div className="h-16 bg-paper-2 rounded-theme" />
        <div className="h-36 bg-paper-2 rounded-theme" />
        <div className="h-72 bg-paper-2 rounded-theme" />
        <div className="h-48 bg-paper-2 rounded-theme" />
        <div className="h-12 bg-paper-2 rounded-theme" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="wrap py-20 text-center">
        <h1 className="text-xl font-bold mb-2 text-ink">Carrinho vazio ou expirado</h1>
        <p className="text-mute mb-6 max-w-md mx-auto">
          Isso acontece quando o pedido já foi finalizado ou o link ficou antigo. Escolha os produtos novamente para continuar.
        </p>
        <Link href="/produtos">
          <Button>Ver produtos disponíveis</Button>
        </Link>
      </div>
    );
  }

  // ============================================================
  // Confirmation Screen
  // ============================================================
  if (step === 'done' && orderResult) {
    return (
      <div className="wrap max-w-lg py-12 text-center">
        <CheckCircle className="h-16 w-16 text-success mx-auto mb-4" aria-hidden="true" />
        <h1 className="text-2xl font-bold mb-2 text-ink">Pedido Confirmado!</h1>
        <p className="text-mute mb-6">
          Seu pedido{' '}
          <strong className="text-accent font-mono">{orderResult.order_number}</strong> foi
          registrado com sucesso.
        </p>

        {orderResult.payment_method === 'pix' && orderResult.pix_code && (
          <div className="card-editorial p-6 mb-6 text-left">
            <h2 className="font-semibold text-ink mb-2">Pagamento via PIX</h2>
            <p className="text-sm text-mute mb-3">
              Copie o código PIX abaixo ou escaneie o QR Code:
            </p>
            {pixCountdown && (
              <p className="text-xs text-accent font-mono mb-3">
                {pixCountdown === 'expirado'
                  ? 'Pix expirado. Gere um novo pedido se ainda quiser comprar.'
                  : `Pix expira em ${pixCountdown}`}
              </p>
            )}
            <div className="bg-paper-2 rounded-theme p-4 mb-3">
              <code className="text-xs text-mute break-all font-mono">
                {orderResult.pix_code}
              </code>
            </div>
            {orderResult.pix_qr_code_url ? (
              <Image
                src={orderResult.pix_qr_code_url}
                alt="QR Code PIX"
                width={160}
                height={160}
                unoptimized
                className="aspect-square w-40 mx-auto rounded-theme mb-3 bg-white p-2"
              />
            ) : (
              <div className="aspect-square w-40 mx-auto bg-white rounded-theme flex items-center justify-center mb-3">
                <QrCode className="h-24 w-24 text-ink" aria-hidden="true" />
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full font-mono text-xs"
              onClick={() => {
                navigator.clipboard
                  .writeText(orderResult.pix_code || '')
                  .then(() => {
                    setPixCopied(true);
                    window.setTimeout(() => setPixCopied(false), 2000);
                  })
                  .catch(() => {
                    /* clipboard blocked — code remains selectable above */
                  });
              }}
            >
              {pixCopied ? 'Código copiado ✓' : 'Copiar Código PIX'}
            </Button>
          </div>
        )}

        {orderResult.boleto_url && (
          <div className="card-editorial p-6 mb-6 text-left">
            <h2 className="font-semibold text-ink mb-2">Boleto gerado</h2>
            <p className="text-sm text-mute mb-4">
              Seu boleto está pronto. O pedido será confirmado após a compensação (1-2 dias úteis).
            </p>
            <a href={orderResult.boleto_url} target="_blank" rel="noopener noreferrer" className="block">
              <Button className="w-full">
                <Banknote className="h-4 w-4" aria-hidden="true" />
                Visualizar / baixar boleto
              </Button>
            </a>
          </div>
        )}

        {orderResult.payment_method === 'pickup_payment' && (
          <div className="card-editorial p-6 mb-6 text-left">
            <h2 className="font-semibold text-ink mb-2">Pagamento na retirada</h2>
            <p className="text-sm text-mute">
              Separe o valor de <strong className="text-accent font-mono">{formatPrice(orderResult.total)}</strong> para pagar ao retirar o pedido na loja.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href={`/pedido/${orderResult.order_id}`}>
            <Button variant="ghost" className="font-mono text-xs">Acompanhar Pedido</Button>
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
    <div className="wrap py-8">
      <Link
        href="/carrinho"
        className="inline-flex min-h-11 items-center gap-2 rounded-theme px-2 -ml-2 text-sm text-ink-2 hover:text-accent mb-6 transition-colors font-mono"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar ao carrinho
      </Link>

      <h1 className="text-2xl font-bold mb-6 text-ink">Finalizar Pedido</h1>

      {/* Step indicator */}
      <ol className="flex items-center gap-2 mb-8" aria-label="Progresso do checkout">
        {[
          { id: 'details', label: 'Dados & Entrega' },
          { id: 'payment', label: 'Pagamento' },
          { id: 'done', label: 'Confirmação' },
        ].map((s, i) => {
          const order = { details: 0, payment: 1, done: 2 }[step];
          const done = i < order;
          const current = i === order;
          return (
            <li key={s.id} className="flex items-center gap-2 flex-1 last:flex-none">
              <span
                className={`flex items-center justify-center h-7 w-7 rounded-full text-xs font-mono font-bold shrink-0 transition-colors ${
                  current
                    ? 'bg-accent text-accent-ink'
                    : done
                    ? 'bg-accent/20 text-accent'
                    : 'bg-card border border-hair text-ink-2'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              <span className={`micro hidden sm:block ${current ? 'text-ink' : 'text-ink-2'}`}>{s.label}</span>
              {i < 2 && <span className={`flex-1 h-px ${done ? 'bg-accent/40' : 'bg-hair'}`} />}
            </li>
          );
        })}
      </ol>

      {/* Order Summary */}
      <div className="card-editorial p-4 mb-6">
        <h2 className="font-semibold text-sm mb-3 text-ink">Resumo do Pedido</h2>
        {cart.items.map((item) => (
          <div key={item.id} className="flex justify-between text-sm py-1">
            <span className="text-ink-2">
              {item.product_name}{' '}
              {item.variant_name ? `(${item.variant_name})` : ''} x{item.quantity}
            </span>
            <span className="text-ink font-mono">
              {formatPrice(item.total_price)}
            </span>
          </div>
        ))}
        {cart.coupon_code && (
          <div className="flex justify-between text-sm py-1 text-success">
            <span>Cupom: {cart.coupon_code}</span>
            <span className="font-mono">-{formatPrice(cart.discount)}</span>
          </div>
        )}
        {(cart.shipping_cost > 0 || (cart.shipping_days ?? 0) > 0) && (
          <div className="flex justify-between text-sm py-1 text-ink-2">
            <span>
              Frete{cart.shipping_service ? ` (${cart.shipping_service})` : ''}
              {(cart.shipping_days ?? 0) > 0 ? ` · ${cart.shipping_days} dias` : ''}
            </span>
            <span className="font-mono">
              {cart.shipping_cost === 0 ? 'Grátis' : formatPrice(cart.shipping_cost)}
            </span>
          </div>
        )}
        <div className="border-t border-hair pt-2 mt-2 flex justify-between items-baseline">
          <span className="font-bold text-ink">Total</span>
          <span className="display text-2xl text-accent tabular-nums">{formatPrice(cart.total)}</span>
        </div>
      </div>

      {step === 'details' ? (
        <>
          {/* Customer Info */}
          <div className="card-editorial p-6 mb-6">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2 text-ink">
              <User className="h-5 w-5 text-accent" aria-hidden="true" />
              Dados do Cliente
            </h2>
            <div className="space-y-3">
              <FormField
                id="customer-name"
                label="Nome completo"
                placeholder="Nome completo *"
                autoComplete="name"
                {...customerForm.register('name')}
                error={customerForm.formState.errors.name?.message}
              />
              <FormField
                id="customer-email"
                label="E-mail"
                type="email"
                inputMode="email"
                spellCheck={false}
                autoComplete="email"
                placeholder="E-mail"
                {...customerForm.register('email')}
                error={customerForm.formState.errors.email?.message}
              />
              <FormField
                id="customer-phone"
                label="Telefone / WhatsApp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="Telefone: (11) 99999-9999 *"
                {...customerForm.register('phone')}
                error={customerForm.formState.errors.phone?.message}
              />
              <label className="flex items-start gap-3 rounded-theme border border-hair bg-card/70 p-3 text-sm text-ink-2">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--accent)]"
                  {...customerForm.register('whatsapp_opt_in')}
                />
                <span>
                  Aceito receber mensagens desta loja pelo WhatsApp sobre meu pedido, ofertas e atendimento.
                  Posso sair quando quiser em Minha Conta.
                </span>
              </label>
              <FormField
                id="customer-document"
                label="CPF ou CNPJ"
                placeholder="CPF ou CNPJ *"
                {...customerForm.register('document', {
                  onChange: (e) => {
                    e.target.value = formatDocument(e.target.value);
                  },
                })}
                error={customerForm.formState.errors.document?.message}
              />
            </div>
          </div>

          {/* Shipping */}
          <div className="card-editorial p-6 mb-6">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2 text-ink">
              <Truck className="h-5 w-5 text-accent" aria-hidden="true" />
              Entrega ou Retirada
            </h2>
            <div className="flex gap-3 mb-4">
              {[
                { value: 'store_pickup' as const, label: 'Retirar na Loja', icon: Store },
                { value: 'delivery' as const, label: 'Entrega', icon: Truck },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleShippingMethodChange(opt.value)}
                  className={`flex-1 p-4 rounded-theme border text-sm font-medium text-center transition-all ${
                    shippingMethod === opt.value
                      ? 'border-accent bg-accent/10 text-ink font-semibold'
                      : 'border-hair bg-card text-ink-2 hover:border-accent/50'
                  }`}
                >
                  <opt.icon className="h-6 w-6 mx-auto mb-1" aria-hidden="true" />
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Delivery address fields — CEP primeiro (preenche o resto via ViaCEP) */}
            {shippingMethod === 'delivery' && (
              <div className="space-y-3 border-t border-hair pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 sm:col-span-1">
                    <FormField
                      id="shipping-zip"
                      label="CEP"
                      placeholder="CEP *"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      {...shippingForm.register('zip_code')}
                      error={shippingForm.formState.errors.zip_code?.message}
                    />
                  </div>
                  <div className="hidden sm:block" aria-hidden="true" />
                  <div className="col-span-2">
                    <FormField
                      id="shipping-street"
                      label="Rua"
                      placeholder="Rua *"
                      autoComplete="address-line1"
                      {...shippingForm.register('street')}
                      error={shippingForm.formState.errors.street?.message}
                    />
                  </div>
                  <div>
                    <FormField
                      id="shipping-number"
                      label="Número"
                      placeholder="Número *"
                      {...shippingForm.register('number')}
                      error={shippingForm.formState.errors.number?.message}
                    />
                  </div>
                  <div>
                    <FormField
                      id="shipping-complement"
                      label="Complemento"
                      placeholder="Complemento"
                      {...shippingForm.register('complement')}
                      error={shippingForm.formState.errors.complement?.message}
                    />
                  </div>
                  <div>
                    <FormField
                      id="shipping-neighborhood"
                      label="Bairro"
                      placeholder="Bairro *"
                      {...shippingForm.register('neighborhood')}
                      error={shippingForm.formState.errors.neighborhood?.message}
                    />
                  </div>
                  <div>
                    <FormField
                      id="shipping-city"
                      label="Cidade"
                      placeholder="Cidade *"
                      {...shippingForm.register('city')}
                      error={shippingForm.formState.errors.city?.message}
                    />
                  </div>
                  <div>
                    <FormField
                      id="shipping-state"
                      label="Estado (UF)"
                      placeholder="UF *"
                      maxLength={2}
                      {...shippingForm.register('state')}
                      error={shippingForm.formState.errors.state?.message}
                    />
                  </div>
                  <div className="hidden sm:block" aria-hidden="true" />
                </div>

                {/* Freight options (real quote by CEP) */}
                <div className="border-t border-hair pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-ink">Opções de frete</h3>
                    {freightLoading && (
                      <Loader2 className="h-4 w-4 animate-spin text-mute" aria-hidden="true" />
                    )}
                  </div>
                  {freightError && (
                    <p className="text-xs text-alert mb-2">{freightError}</p>
                  )}
                  {!freightLoading && !freightError && shippingOptions.length === 0 && (
                    <p className="text-xs text-mute">
                      Informe o CEP para calcular o frete e o prazo de entrega.
                    </p>
                  )}
                  <div className="space-y-2">
                    {shippingOptions.map((opt) => (
                      <label
                        key={opt.service}
                        className={`flex items-center justify-between gap-3 p-3 rounded-theme border cursor-pointer transition-all ${
                          selectedService === opt.service
                            ? 'border-accent bg-accent/10'
                            : 'border-hair bg-card hover:border-accent/50'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm text-ink">
                          <input
                            type="radio"
                            name="shipping-option"
                            value={opt.service}
                            checked={selectedService === opt.service}
                            onChange={() => {
                              setSelectedService(opt.service);
                              void fetchFreight(opt.service);
                            }}
                          />
                          <span>
                            <span className="font-medium">{opt.service}</span>
                            <span className="text-mute"> · {opt.carrier}</span>
                            <span className="block text-xs text-ink-2">
                              {opt.days} dia{opt.days === 1 ? '' : 's'} útil
                              {opt.days === 1 ? '' : 'eis'}
                            </span>
                          </span>
                        </span>
                        <span className="font-mono text-sm text-ink">
                          {opt.cost === 0 ? 'Grátis' : formatPrice(opt.cost)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {startError && (
            <div className="card-editorial p-4 mb-6 border-alert/30 bg-alert/5 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-alert shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-alert">{startError}</p>
                <p className="text-xs text-mute mt-1">
                  Verifique os dados obrigatórios e tente novamente.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/carrinho"
              className="inline-flex min-h-11 items-center justify-center rounded-theme border border-hair px-4 py-2 font-mono text-xs uppercase tracking-wider text-ink-2 transition-colors hover:border-accent hover:text-accent"
            >
              Voltar
            </Link>
            <Button
              className="flex-1"
              onClick={handleContinueToPayment}
              disabled={startCheckoutMutation.isPending}
            >
              {startCheckoutMutation.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Processando...
                </span>
              ) : (
                'Continuar para Pagamento'
              )}
            </Button>
          </div>
        </>
      ) : (
        /* Payment Step */
        <>
          <div className="card-editorial p-6 mb-6">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2 text-ink">
              <CreditCard className="h-5 w-5 text-accent" aria-hidden="true" />
              Método de Pagamento
            </h2>
            <div className="space-y-3">
              {[
                { value: 'pix', label: 'PIX', desc: 'Aprovação imediata via QR Code', icon: QrCode },
                { value: 'credit_card', label: 'Cartão de Crédito', desc: 'Checkout seguro, em até 12x', icon: CreditCard },
                { value: 'boleto', label: 'Boleto Bancário', desc: 'Compensa em 1-2 dias úteis', icon: Banknote },
                { value: 'pickup_payment', label: 'Pagar na Retirada', desc: 'Pague ao retirar na loja', icon: Store },
              ].map((opt) => {
                const selected = paymentMethod === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaymentMethod(opt.value)}
                    aria-pressed={selected}
                    className={`w-full p-4 rounded-theme border text-left flex items-center gap-3 transition-all ${
                      selected
                        ? 'border-accent bg-accent/5 ring-1 ring-accent/30'
                        : 'border-hair bg-card hover:border-accent/50'
                    }`}
                  >
                    <opt.icon
                      className={`h-5 w-5 shrink-0 ${selected ? 'text-accent' : 'text-ink-2'}`}
                      aria-hidden="true"
                    />
                    <span className="flex-1 min-w-0">
                      <span className={`block font-medium ${selected ? 'text-accent font-semibold' : 'text-ink'}`}>
                        {opt.label}
                      </span>
                      <span className="block text-xs text-ink-2">{opt.desc}</span>
                    </span>
                    <span
                      className={`grid place-items-center h-5 w-5 rounded-full border-2 shrink-0 transition-colors ${
                        selected ? 'border-accent' : 'border-hair-strong'
                      }`}
                    >
                      {selected && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {checkoutMutation.isError && (
            <div className="card-editorial p-4 mb-6 border-alert/30 bg-alert/5 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-alert shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-alert">
                  {checkoutErrorMessage}
                </p>
                <p className="text-xs text-mute mt-1">
                  Se o botão foi clicado mais de uma vez, aguarde: protegemos seu pedido contra duplicidade.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="ghost" className="font-mono text-xs" onClick={() => setStep('details')}>
              Voltar
            </Button>
            <Button
              className="flex-1"
              onClick={() => checkoutMutation.mutate()}
              disabled={checkoutMutation.isPending}
            >
              {checkoutMutation.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Processando...
                </span>
              ) : (
                `Pagar ${formatPrice(cart.total)}`
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
