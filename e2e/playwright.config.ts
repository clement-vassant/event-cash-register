import { defineConfig, devices } from '@playwright/test';

/**
 * The suite runs against an already started stack (docker compose up).
 * E2E_BASE_URL: the frontend, E2E_API_URL: the backend (used for health checks only).
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'on-failure' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  },
  projects: [
    // Volunteers sell from a phone at the counter; the organiser prepares from a laptop.
    { name: 'volunteer-phone', use: { ...devices['Pixel 7'] }, grep: /@volunteer/ },
    { name: 'organiser-desktop', use: { ...devices['Desktop Chrome'] }, grepInvert: /@volunteer/ },
  ],
});
