import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@thuram/types': path.resolve(__dirname, './src/vendor/thuram-types/index.ts'),
      '@thuram/ui': path.resolve(__dirname, './src/vendor/thuram-ui/index.ts'),
    },
  },
});
