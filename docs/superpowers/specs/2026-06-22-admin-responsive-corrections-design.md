# Admin Responsive Corrections Design

## Goal

Corrigir falhas de escala, posição, overflow, responsividade e dark mode no painel admin sem alterar seu design visual.

## Constraints

- Preservar cores, tipografia, espaçamentos, formas e hierarquia atuais.
- Não redesenhar páginas nem substituir padrões visuais existentes.
- Corrigir primeiro primitives e layout compartilhados; tratar exceções locais somente quando necessário.
- Manter rotas, APIs, dados e comportamento funcional inalterados.

## Design

### Shared layout

- Remover padding móvel duplicado entre `main` e seu content wrapper.
- Evitar ativar simultaneamente sidebar desktop e grids densos em largura de tablet.
- Limitar crescimento do conteúdo em telas ultrawide sem mudar sua aparência em desktop comum.

### Responsive overlays

- Manter aparência atual dos modais e menus.
- Adicionar margem segura, largura limitada à viewport, altura máxima e scroll interno.
- Normalizar camadas para impedir conflito entre sidebar, menus, modais, tours e toasts.

### Components

- Limitar toast, notificações, command palette e dropdowns à viewport.
- Substituir classe Tailwind dinâmica do skeleton por mapa estático.
- Manter tabelas como estão, adicionando contenção de overflow onde falta.
- Tornar preview da aparência dependente da viewport sem mudar moldura ou conteúdo.

### Dark mode

- Usar tokens semânticos existentes nas superfícies compartilhadas.
- Não criar nova paleta nem modificar tema claro.
- Corrigir apenas combinações fixas que invalidam o dark mode já oferecido.

## Verification

- Testes Vitest para classes responsivas e variantes do skeleton.
- Testes existentes do admin completos.
- Typecheck/build do admin.
- Verificação visual em desktop, tablet e mobile quando Chromium estiver disponível.

## Acceptance

- Nenhum overflow horizontal no shell ou overlays em 320px ou mais.
- Ações de modais permanecem acessíveis em viewport baixa.
- Tablet não recebe simultaneamente sidebar ampla e layout desktop denso.
- Dark mode não mistura superfícies brancas com texto preparado para fundo escuro.
- Aparência desktop clara permanece equivalente à atual.
