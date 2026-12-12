import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Lange KI-Simulationen nur im CI in voller Länge (GitHub setzt CI); lokal kürzer, siehe aiMarket.test.ts
    provide: { longSimulations: Boolean(process.env.CI) },
  },
});
