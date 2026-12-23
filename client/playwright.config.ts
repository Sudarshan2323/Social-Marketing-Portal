import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests-e2e',
  timeout: 45_000,
  reporter: 'list',
  fullyParallel: false,
  use: {
    baseURL: 'http://localhost:5175',
    channel: 'chrome',
    headless: true,
    trace: 'off',
    permissions: ['geolocation'],
    geolocation: { latitude: 18.5204, longitude: 73.8567 },
  },
  webServer: [
    {
      command: 'node ../server/dist/server.js',
      port: 5050,
      reuseExistingServer: true,
      timeout: 20_000,
    },
    {
      command: 'npx vite --port 5175',
      port: 5175,
      reuseExistingServer: true,
      timeout: 20_000,
    },
  ],
});
