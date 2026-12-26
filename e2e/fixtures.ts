import { expect, test as base } from '@playwright/test';

export interface Credentials {
  readonly username: string;
  readonly password: string;
}

export type LoginUser = 'admin' | 'bob' | Credentials;

export interface AudioState {
  readonly src: string;
  readonly currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly error: { readonly code: number; readonly message: string } | null;
}

export const USERS: Record<'admin' | 'bob', Credentials> = {
  admin: { username: 'admin', password: 'password' },
  bob: { username: 'bob', password: 'password' },
};

interface Fixtures {
  readonly login: (user?: LoginUser) => Promise<void>;
  readonly getAudioState: () => Promise<AudioState>;
}

export const test = base.extend<Fixtures>({
  login: async ({ page }, use) => {
    await use(async (user: LoginUser = 'admin') => {
      const creds = typeof user === 'string' ? USERS[user] : user;
      await page.goto('/');
      await page.getByLabel('Usuario').fill(creds.username);
      await page.getByLabel('Contraseña').fill(creds.password);
      await page.getByRole('button', { name: 'Entrar' }).click();
      await expect(
        page.getByRole('button', { name: 'Biblioteca' }).filter({ visible: true }),
      ).toBeVisible();
    });
  },

  getAudioState: async ({ page }, use) => {
    await use(async () => {
      return page.evaluate(() => {
        const audio = document.querySelector('audio');
        if (!audio) {
          throw new Error('Expected a persistent <audio> element in the document.');
        }
        return {
          src: audio.currentSrc || audio.src || '',
          currentTime: audio.currentTime,
          duration: audio.duration,
          paused: audio.paused,
          error: audio.error ? { code: audio.error.code, message: audio.error.message } : null,
        };
      });
    });
  },
});

export { expect };
