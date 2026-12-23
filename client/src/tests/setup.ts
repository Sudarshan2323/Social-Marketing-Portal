import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (!globalThis.fetch) {
  globalThis.fetch = vi.fn();
}
