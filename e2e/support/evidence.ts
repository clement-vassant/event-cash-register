import { type Page, test as base } from '@playwright/test';

/**
 * Given / When / Then as Playwright steps. The HTML report and the test book posted on the
 * pull request show each step; each Then (or And) keeps a screenshot of what the person sees.
 * While a step runs, its title is captioned at the bottom of the page, so the video says
 * which step it shows. With E2E_STEP_HOLD_MS (set by the CI), each step stays on screen that
 * long once done, so the video can be followed at reading speed.
 */
const stepHoldMs = Number(process.env.E2E_STEP_HOLD_MS ?? 0);

let currentPage: Page | undefined;
let currentCaption = '';

// Overriding the page fixture (not an automatic fixture) keeps API-only tests without a page,
// so without an empty video.
export const test = base.extend({
  page: async ({ page }, use) => {
    currentPage = page;
    currentCaption = '';
    // A navigation replaces the document, and the caption with it.
    page.on('domcontentloaded', () => void showCaption(page, currentCaption));
    await use(page);
    currentPage = undefined;
  },
});

export function given<T>(situation: string, body: () => Promise<T>): Promise<T> {
  return step(`Given ${situation}`, body, stepHoldMs);
}

export function when<T>(action: string, body: () => Promise<T>): Promise<T> {
  return step(`When ${action}`, body, stepHoldMs);
}

export function then(page: Page, outcome: string, body: () => Promise<void>): Promise<void> {
  return outcomeStep(page, `Then ${outcome}`, body);
}

export function and(page: Page, outcome: string, body: () => Promise<void>): Promise<void> {
  return outcomeStep(page, `And ${outcome}`, body);
}

function outcomeStep(page: Page, title: string, body: () => Promise<void>): Promise<void> {
  return step(
    title,
    async () => {
      await body();
      await test.info().attach(title, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      });
    },
    stepHoldMs * 2,
  );
}

async function step<T>(title: string, body: () => Promise<T>, holdMs: number): Promise<T> {
  return test.step(title, async () => {
    currentCaption = title;
    if (currentPage) await showCaption(currentPage, title);
    const result = await body();
    // Evidence pacing only: every assertion above already waited for its own condition.
    if (currentPage && holdMs > 0) await currentPage.waitForTimeout(holdMs);
    return result;
  });
}

/**
 * A closed shadow root keeps the caption out of every locator (text, role, label), and
 * pointer-events: none keeps it out of the clicks: the tests cannot tell it is there.
 */
async function showCaption(page: Page, caption: string): Promise<void> {
  if (!caption) return;
  await page
    .evaluate((text) => {
      const id = 'e2e-step-caption';
      document.getElementById(id)?.remove();
      const host = document.createElement('div');
      host.id = id;
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'closed' });
      const bar = document.createElement('div');
      bar.textContent = text;
      bar.style.cssText =
        'margin:0 auto;padding:10px 16px;background:rgba(17,24,39,.85);color:#fff;' +
        'font:600 18px/1.35 system-ui,sans-serif;text-align:center;';
      // The recorder only keeps frames when the page repaints: this moving line keeps it
      // recording while a step holds still on screen.
      const pulse = document.createElement('div');
      pulse.style.cssText = 'height:3px;background:#60a5fa;animation:e2e-pulse 1s linear infinite;';
      const style = document.createElement('style');
      style.textContent = '@keyframes e2e-pulse{from{width:0}to{width:100%}}';
      shadow.append(style, bar, pulse);
      (document.body ?? document.documentElement).append(host);
    }, caption)
    .catch(() => undefined);
}
