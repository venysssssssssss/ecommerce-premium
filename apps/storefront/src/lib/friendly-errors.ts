export function friendlyCommerceError(message: string | undefined, fallback: string): string {
  const raw = (message || '').trim();
  const normalized = raw.toLowerCase();

  if (!raw) return fallback;
  if (normalized.includes('cart not found') || normalized.includes('carrinho não encontrado')) {
    return 'Esse carrinho expirou ou já foi finalizado. Volte para os produtos e monte o carrinho novamente.';
  }
  if (normalized.includes('cart is empty') || normalized.includes('carrinho vazio')) {
    return 'Seu carrinho está vazio. Escolha um produto para continuar a compra.';
  }
  if (normalized.includes('insufficient stock') || normalized.includes('sem estoque')) {
    return 'Um item do carrinho ficou sem estoque. Remova o item ou fale com a loja pelo WhatsApp.';
  }
  if (normalized.includes('payment provider') || normalized.includes('gateway')) {
    return 'O pagamento não respondeu agora. Nenhum pedido duplicado foi criado; tente novamente em alguns instantes.';
  }
  if (normalized.includes('already registered') || normalized.includes('já cadastrado')) {
    return 'Esse e-mail já tem cadastro. Entre na sua conta ou recupere a senha para continuar.';
  }
  if (normalized.includes('weak password') || normalized.includes('senha')) {
    return 'Use uma senha com pelo menos 8 caracteres para proteger sua conta.';
  }
  if (normalized.includes('failed to fetch') || normalized.includes('network')) {
    return 'Não conseguimos conectar agora. Confira sua internet e tente de novo.';
  }

  return raw.length > 180 ? fallback : raw;
}
