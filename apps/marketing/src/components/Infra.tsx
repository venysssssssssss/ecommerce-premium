import {
  Store,
  ShoppingBag,
  Boxes,
  CreditCard,
  Users,
  Tag,
  BarChart3,
  Plug,
  Crown,
} from 'lucide-react';

const LAYERS = [
  {
    name: 'VENDA',
    items: [
      { icon: Store, label: 'Vitrine', desc: 'Loja no ar com template profissional' },
      { icon: ShoppingBag, label: 'Catálogo', desc: 'Produtos, categorias e marcas' },
      { icon: CreditCard, label: 'Checkout', desc: 'Pix, cartão e boleto' },
    ],
  },
  {
    name: 'OPERAÇÃO',
    items: [
      { icon: Boxes, label: 'Estoque', desc: 'Saldo, reserva e alerta de parado' },
      { icon: Tag, label: 'Promoções', desc: 'Cupons e campanhas' },
      { icon: Users, label: 'Clientes', desc: 'Base, carrinhos e recompra' },
    ],
  },
  {
    name: 'DECISÃO',
    items: [
      { icon: BarChart3, label: 'Relatórios', desc: 'Funil, ABC e cohort' },
      { icon: Crown, label: 'Planos', desc: 'Do Starter ao Scale' },
      { icon: Plug, label: 'Integrações', desc: 'Stripe, Mercado Pago e WhatsApp' },
    ],
  },
];

/** Camada de operação inteira — mapa conectado de capacidades verificadas. */
export function Infra() {
  return (
    <section className="section section-tint" id="plataforma" data-scene="control">
      <div className="wrap">
        <header className="section-head">
          <p className="eyebrow mono">
            <span className="dot">●</span> A PLATAFORMA
          </p>
          <h2>Um sistema. Três camadas. Zero emenda.</h2>
          <p>
            Do produto cadastrado ao relatório que aponta a próxima ação, tudo corre no mesmo
            banco, na mesma tela, no mesmo painel.
          </p>
        </header>

        <div className="infra-map">
          {LAYERS.map((layer, li) => (
            <div className="infra-layer" key={layer.name}>
              <p className="mono infra-layer-name">
                <span className="infra-idx">0{li + 1}</span> {layer.name}
              </p>
              <div className="infra-cells">
                {layer.items.map((it) => (
                  <div className="infra-cell" key={it.label}>
                    <it.icon size={18} className="infra-ic" aria-hidden="true" />
                    <strong>{it.label}</strong>
                    <span>{it.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="infra-flow mono" aria-hidden="true">
            FLUXO CONTÍNUO → VENDA · OPERAÇÃO · DECISÃO
          </div>
        </div>
      </div>
    </section>
  );
}
