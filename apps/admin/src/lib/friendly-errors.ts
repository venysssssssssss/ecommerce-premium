export function friendlyAdminError(message: string | undefined, fallback = 'Não foi possível carregar esta área agora. Tente novamente.'): string {
  const raw = (message || '').trim();
  if (!raw) return fallback;
  if (raw.startsWith('{') || raw.startsWith('[') || raw.length > 180) return fallback;
  if (raw.toLowerCase().includes('failed to fetch')) {
    return 'Não conseguimos conectar com o servidor. Confira sua internet e tente novamente.';
  }
  return raw;
}
