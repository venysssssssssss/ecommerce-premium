import { vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

// Mock localStorage
const store: Record<string, string> = {};
global.localStorage = {
  getItem: vi.fn((key: string) => store[key] ?? null),
  setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
  removeItem: vi.fn((key: string) => { delete store[key]; }),
  clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]); }),
  get length() { return Object.keys(store).length; },
  key: vi.fn((i: number) => Object.keys(store)[i] ?? null),
} as unknown as Storage;

// Mock scrollTo for jsdom
global.scrollTo = vi.fn() as unknown as typeof global.scrollTo;
