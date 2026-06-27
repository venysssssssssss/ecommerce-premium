# Correcoes visuais do painel admin

Data: 2026-06-22

## Objetivo

Corrigir falhas de escala, posicao, overflow, responsividade e dark mode no
painel administrativo sem mudar sua identidade visual.

## Concluido

- Removido padding duplicado do shell em telas pequenas.
- Sidebar desktop movida do breakpoint `md` para `lg`.
- Menu movel estendido para tablets abaixo de `1024px`.
- Conteudo principal limitado a `1600px` em telas ultrawide.
- Toast, notificacoes, command palette, dropdowns e menu de ajuda limitados a
  largura da viewport.
- Criadas classes compartilhadas `admin-surface`, `admin-overlay` e
  `admin-dialog`.
- Modais principais receberam margem segura, altura maxima e scroll interno.
- Superficies compartilhadas passaram a usar tokens existentes de dark mode.
- Bridge global de dark mode aplicada para classes Tailwind fixas que ainda
  quebravam contraste em telas com `bg-white`, `text-ink-*` e `border-ink-*`.
- Primeiro item do ranking de top produtos recebeu estilo proprio no dark mode.
- Banner de e-mail nao verificado recebeu classes semanticas para manter
  contraste e alinhamento no dark mode.
- Notificacao lateral de plano ao lado da logo foi removida.
- Botao de notificacao ao lado da logo foi removido.
- Seletor de lojas passou a carregar as lojas reais do usuario via API.
- Backend de lojas deixou de expor todas as lojas para admins de tenant;
  agora usa membership, com excecao apenas para papeis de plataforma.
- Seletor passou a permitir criacao de nova loja quando o plano tem espaco.
- Criacao de loja continua bloqueada pelo limite `max_stores` do plano ativo.
- Skeleton de cards passou a usar classes Tailwind estaticas.
- Grade do uploader usa duas colunas no mobile e quatro a partir de `sm`.
- Preview da storefront usa altura baseada na viewport, mantendo limite de
  `720px`.
- Criado teste de contratos responsivos e ampliado teste de skeleton.
- Adicionados testes de contratos para dark mode, seletor de lojas e regra de
  limite por plano.
- Imagem Docker do admin reconstruida e container recriado.

## Validacoes executadas

- Testes focados: 33 testes aprovados.
- TypeScript `tsc --noEmit`: aprovado.
- `python3 -m py_compile` no backend alterado: aprovado.
- Build de producao Next.js: aprovado.
- Container `thuram-api`: healthy.
- Container `thuram-admin`: healthy na porta `3001`.
- `http://127.0.0.1:3001/admin`: `200 OK`.

## Pendente

- Instalar Chromium do Playwright e validar visualmente em `320`, `375`, `768`,
  `1024`, `1440` e `1920px`.
- Conferir manualmente o fluxo de criacao de nova loja com plano limitado e
  ilimitado no seletor.
- Auditar dark mode pagina por pagina. Shell, primitives e modais principais
  foram migrados, mas paginas ainda possuem classes de cor fixas.
- Criar baselines visuais mobile e tablet para impedir regressoes futuras.

## Arquivos afetados

As mudancas abrangem o CSS global do admin, shell responsivo, componentes de
layout e UI, seletor de lojas, regras de permissao/limite no backend, modais de
paginas operacionais e testes.
