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
- Skeleton de cards passou a usar classes Tailwind estaticas.
- Grade do uploader usa duas colunas no mobile e quatro a partir de `sm`.
- Preview da storefront usa altura baseada na viewport, mantendo limite de
  `720px`.
- Criado teste de contratos responsivos e ampliado teste de skeleton.
- Imagem Docker do admin reconstruida e container recriado.

## Validacoes executadas

- Testes focados: 32 testes aprovados.
- Suite completa: 289 testes aprovados antes do ultimo bloco de classes.
- TypeScript `tsc --noEmit`: aprovado.
- Build de producao Next.js: aprovado.
- `git diff --check`: aprovado.
- Container `thuram-admin`: healthy na porta `3011`.

## Pendente

- Reexecutar a suite completa apos o ultimo bloco. O ambiente passou a emitir
  `Failed to create stream fd: Operation not permitted` durante o Vitest; nao
  houve falha funcional identificada.
- Instalar Chromium do Playwright e validar visualmente em `320`, `375`, `768`,
  `1024`, `1440` e `1920px`.
- Conferir manualmente login, dashboard, tabelas, modais e configuracao de
  aparencia no container reconstruido.
- Auditar dark mode pagina por pagina. Shell, primitives e modais principais
  foram migrados, mas paginas ainda possuem classes de cor fixas.
- Criar baselines visuais mobile e tablet para impedir regressoes futuras.

## Arquivos afetados

As mudancas abrangem o CSS global do admin, shell responsivo, componentes de
layout e UI, modais de paginas operacionais e testes. APIs, schemas, rotas e
regras de negocio nao foram alterados.
