import { expect, type Page } from '@playwright/test';

const STORAGE_KEY = 'organizerSession';

type OrganizerSession = { token: string; expiresAt: string };

/**
 * The session token as the front keeps it, in the tab's sessionStorage. Used only to put the tab in a
 * state a real organizer reaches by waiting or by bad luck (a token the back no longer accepts), which
 * a test cannot wait for.
 */
export class OrganizerSessionStorage {
  constructor(private readonly page: Page) {}

  /**
   * The token keeps its future expiry, so the front still sends it, but its signature no longer matches:
   * the back refuses it exactly like a token signed before a secret rotation.
   */
  async tamperWithTheToken(): Promise<void> {
    const stored = await this.page.evaluate((key) => sessionStorage.getItem(key), STORAGE_KEY);
    expect(stored, 'the organizer has a session token in this tab').not.toBeNull();
    const session = JSON.parse(stored ?? '{}') as OrganizerSession;
    const [header, payload] = session.token.split('.');
    const tampered: OrganizerSession = { ...session, token: `${header}.${payload}.tampered-signature` };
    await this.page.evaluate(
      ([key, value]) => sessionStorage.setItem(key, value),
      [STORAGE_KEY, JSON.stringify(tampered)] as const,
    );
  }
}
