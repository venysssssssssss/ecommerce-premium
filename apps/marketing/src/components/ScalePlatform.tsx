import { Building2, Fingerprint, Layers, Plug, Scale, UserCog } from 'lucide-react';

/**
 * ScalePlatform — Ato 08: "Cresça sem remendo."
 * Diagrama = módulos reais do sistema. Direita: a tese de negócio primeiro, técnica depois.
 */
const DIAGRAM = [
  { name: 'LOJAS', items: ['Multi-loja', 'Multi-marca', 'Domínio próprio'] },
  { name: 'PESSOAS', items: ['Usuários', '7 papéis', 'Permissões', 'Convites'] },
  { name: 'GOVERNO', items: ['Auditoria', 'Assinatura', 'Faturamento'] },
  { name: 'EXTENSÃO', items: ['API', 'Chaves de API', 'Webhooks', 'Integrações'] },
] as const;

export function ScalePlatform() {
  return (
    <section className="act scale" id="plataforma" data-scene="scale">
      <div className="wrap scale-wrap">
        <div>
          <p className="act-kicker mono">
            <span className="dot">●</span> PLATAFORMA
          </p>
          <h2 className="act-title">
            Cresça sem transformar
            <br />
            a operação em <span className="act-green">remendo.</span>
          </h2>
          <p className="scale-claim">
            Loja nova não é instalar outro sistema. É cadastrar no mesmo.
          </p>
          <p className="scale-note">
            Cada marca tem vitrine, tema e domínio próprios — e o dono continua vendo tudo em um
            painel, com auditoria de quem mexeu no quê e faturamento separado por loja.
          </p>
          <p className="act-foot mono">TUDO ABAIXO É MÓDULO DO MESMO SISTEMA · NÃO SÃO APPS AVULSOS</p>
        </div>

        <div className="scale-diagram">
          {DIAGRAM.map((row) => (
            <div key={row.name} className="scale-row">
              <p className="scale-row-name mono">{row.name}</p>
              <div className="scale-row-items">
                {row.items.map((i) => (
                  <span key={i} className="scale-item">
                    {i}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div className="scale-row is-final">
            <p className="scale-row-name mono">PRÓXIMO PASSO</p>
            <div className="scale-row-items">
              <span className="scale-item">Growth actions</span>
              <span className="scale-item">Relatórios</span>
              <span className="scale-item">Decisão de estoque</span>
              <span className="scale-item">Nova campanha</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ícones: garantir single-import (aparecem nas variantes do diagrama quando telas maior) */
export const _scaleIcons = { Building2, Fingerprint, Layers, Plug, Scale, UserCog };
