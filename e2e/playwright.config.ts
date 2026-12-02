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
  reporter: [
    ['list'],
    ['html', { open: process.env.CI ? 'never' : 'on-failure' }],
    // Read by the CI to post the test book (steps, screenshots, videos) on the pull request.
    ['json', { outputFile: 'e2e-results.json' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    // QA evidence: every test keeps a video, a final screenshot and a trace, shown in the HTML report.
    video: 'on',
    screenshot: 'on',
    trace: 'on',
    // Slows every action down in the CI, so the video of a journey can be followed.
    launchOptions: { slowMo: Number(process.env.E2E_SLOW_MO_MS ?? 0) },
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  },
  projects: [
    // Volunteers sell from a phone at the counter; the organizer prepares from a laptop.
    { name: 'volunteer-phone', use: { ...devices['Pixel 7'] }, grep: /@volunteer/ },
    { name: 'organizer-desktop', use: { ...devices['Desktop Chrome'] }, grepInvert: /@volunteer/ },
  ],
});
