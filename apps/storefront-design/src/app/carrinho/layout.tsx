import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Carrinho | FAST SHOPPING',
  description: 'Revise seus itens e finalize sua compra.',
  robots: { index: false, follow: false },
};

export default function CartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
