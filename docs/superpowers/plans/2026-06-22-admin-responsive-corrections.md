# Admin Responsive Corrections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir escala, posição, overflow, responsividade e dark mode do admin sem alterar seu design.

**Architecture:** Aplicar correções primeiro no shell e nos componentes compartilhados. Manter markup e identidade atuais; exceções locais recebem somente classes responsivas necessárias.

**Tech Stack:** Next.js 14, React 18, Tailwind CSS 3, Vitest, Testing Library.

---

### Task 1: Responsive shell

**Files:**
- Modify: `apps/admin/src/components/layout/AuthWrapper.tsx`
- Modify: `apps/admin/src/components/layout/Sidebar.tsx`
- Modify: `apps/admin/src/app/globals.css`
- Test: `apps/admin/tests/responsive-layout.test.tsx`

- [ ] **Step 1: Write failing structural tests**

Render authenticated shell and assert content uses `admin-content`, sidebar starts at `lg`, and no CSS rule pads `<main>` directly on mobile.

```tsx
expect(screen.getByTestId('admin-content')).toHaveClass('admin-content');
expect(screen.getByTestId('desktop-sidebar')).toHaveClass('lg:flex');
expect(css).not.toContain('.flex.h-screen > main { padding:');
```

- [ ] **Step 2: Verify RED**

Run: `rtk npm test -- responsive-layout.test.tsx`
Expected: FAIL because identifiers/classes do not exist.

- [ ] **Step 3: Implement shell correction**

Use `min-h-dvh`, `min-w-0`, `overflow-x-hidden`, an inner `admin-content mx-auto w-full`, desktop sidebar at `lg`, and remove the mobile selector that pads `<main>`.

- [ ] **Step 4: Verify GREEN**

Run: `rtk npm test -- responsive-layout.test.tsx`
Expected: PASS.

### Task 2: Shared overlays and fixed-width components

**Files:**
- Modify: `apps/admin/src/app/globals.css`
- Modify: `apps/admin/src/components/ui/ToastContainer.tsx`
- Modify: `apps/admin/src/components/layout/NotificationBell.tsx`
- Modify: `apps/admin/src/components/ui/CommandPalette.tsx`
- Test: `apps/admin/tests/ToastContainer.test.tsx`
- Test: `apps/admin/tests/responsive-overlays.test.tsx`

- [ ] **Step 1: Write failing class tests**

```tsx
expect(screen.getByTestId('toast-container')).toHaveClass('inset-x-4');
expect(screen.getByTestId('notification-panel')).toHaveClass('max-w-[calc(100vw-2rem)]');
expect(screen.getByTestId('command-palette-panel')).toHaveClass('mx-4');
```

- [ ] **Step 2: Verify RED**

Run: `rtk npm test -- ToastContainer.test.tsx responsive-overlays.test.tsx`
Expected: FAIL on missing responsive classes/test IDs.

- [ ] **Step 3: Implement bounded positioning**

Use `inset-x-4 sm:left-auto`, `w-auto sm:w-full`, `max-w-[calc(100vw-2rem)]`, viewport padding, and semantic z-index variables. Preserve colors, radii and shadows.

- [ ] **Step 4: Verify GREEN**

Run: `rtk npm test -- ToastContainer.test.tsx responsive-overlays.test.tsx`
Expected: PASS.

### Task 3: Scaling defects

**Files:**
- Modify: `apps/admin/src/components/ui/Skeletons.tsx`
- Modify: `apps/admin/src/app/configuracoes/aparencia/page.tsx`
- Modify: `apps/admin/src/components/ui/ImageUploader.tsx`
- Test: `apps/admin/tests/ui-components.test.tsx`

- [ ] **Step 1: Write failing skeleton variants test**

```tsx
render(<SkeletonCards columns={4} />);
expect(screen.getByTestId('skeleton-cards')).toHaveClass('lg:grid-cols-4');
```

- [ ] **Step 2: Verify RED**

Run: `rtk npm test -- ui-components.test.tsx`
Expected: FAIL because dynamic class is not emitted literally.

- [ ] **Step 3: Implement stable scale classes**

Map supported column counts to static Tailwind classes, make image grid `grid-cols-2 sm:grid-cols-4`, and change preview height to bounded viewport height with existing 720px desktop cap.

- [ ] **Step 4: Verify GREEN**

Run: `rtk npm test -- ui-components.test.tsx`
Expected: PASS.

### Task 4: Dark surfaces and local modal containment

**Files:**
- Modify: `apps/admin/src/app/globals.css`
- Modify: admin pages/components containing hand-written `fixed inset-0` dialogs
- Test: `apps/admin/tests/responsive-css.test.ts`

- [ ] **Step 1: Write failing CSS contract test**

Read `globals.css`; require semantic `.admin-surface`, `.admin-overlay`, `.admin-dialog` definitions with viewport bounds and dark token usage.

```ts
expect(css).toContain('.admin-dialog');
expect(css).toContain('max-height: calc(100dvh - 2rem)');
expect(css).toContain('background: var(--surface)');
```

- [ ] **Step 2: Verify RED**

Run: `rtk npm test -- responsive-css.test.ts`
Expected: FAIL because contracts do not exist.

- [ ] **Step 3: Implement shared contracts and migrate dialogs**

Add semantic classes without changing visual tokens. Apply `admin-overlay` and `admin-dialog` to hand-written dialogs; retain page-specific width classes. Replace fixed white shared surfaces with `admin-surface` only where dark mode currently breaks.

- [ ] **Step 4: Verify GREEN and full suite**

Run: `rtk npm test && rtk npm run typecheck && rtk npm run build`
Expected: all commands exit 0.

- [ ] **Step 5: Inspect diff**

Run: `rtk git diff --check && rtk git diff --stat`
Expected: no whitespace errors; changes limited to admin UI/tests.
