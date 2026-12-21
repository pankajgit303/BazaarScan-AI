import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Deterministic env for tests (no real secrets, no external services).
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      WHATSAPP_VERIFY_TOKEN: 'test-verify-token',
      WHATSAPP_APP_SECRET: 'test-app-secret',
      GEMINI_API_KEY: '',
    },
  },
});
