import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <h1 className="text-6xl font-bold text-gold mb-2">404</h1>
      <p className="text-[#A0A0A0] mb-6">Página não encontrada.</p>
      <Link href="/" className="btn-gold">
        Voltar ao Dashboard
      </Link>
    </div>
  );
}
