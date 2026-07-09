import { defineConfig } from 'vitest/config';

/**
 * Minimal vitest runner for pure (non-Angular) unit specs. The specs it runs must not
 * import Angular runtime code — they cover pure builders/helpers only.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
  },
});
