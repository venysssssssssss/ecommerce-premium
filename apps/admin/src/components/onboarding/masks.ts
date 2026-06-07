// Brazilian input masks + ViaCEP lookup for the onboarding store-data step.

/** Mask a CPF (000.000.000-00) or CNPJ (00.000.000/0000-00) based on digit count. */
export function maskCpfCnpj(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

/** Mask a Brazilian phone: (00) 00000-0000 (mobile) or (00) 0000-0000 (landline). */
export function maskPhoneBR(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) {
    return d
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d{1,4})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d{1,4})$/, '$1-$2');
}

/** Mask a CEP: 00000-000. */
export function maskCEP(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/(\d{5})(\d{1,3})$/, '$1-$2');
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** CPF (11) or CNPJ (14) length check — does not validate check digits. */
export function isValidCpfCnpjLength(value: string): boolean {
  const len = digitsOnly(value).length;
  return len === 11 || len === 14;
}

export interface ViaCepAddress {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

/** Look up a Brazilian address by CEP via the public ViaCEP API. Returns null on failure. */
export async function fetchViaCep(cep: string): Promise<ViaCepAddress | null> {
  const clean = digitsOnly(cep);
  if (clean.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (!res.ok) return null;
    const data = (await res.json()) as ViaCepAddress;
    if (data.erro) return null;
    return data;
  } catch {
    return null;
  }
}

/** Build a single-line address string from ViaCEP parts. */
export function formatViaCepAddress(a: ViaCepAddress): string {
  const parts = [a.logradouro, a.bairro, `${a.localidade} - ${a.uf}`].filter(Boolean);
  return parts.join(', ');
}
