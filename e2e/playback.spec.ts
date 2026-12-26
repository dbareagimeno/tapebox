import type { Locator, Page } from '@playwright/test';
import { expect, test, USERS, type AudioState } from './fixtures';

function visibleButton(page: Page, name: string | RegExp): Locator {
  return page.getByRole('button', { name }).filter({ visible: true });
}

function visibleMiniPlayer(page: Page): Locator {
  return page
    .locator('main ~ :not([role="dialog"])')
    .filter({ has: page.getByRole('button', { name: /^(Reproducir|Pausar)$/ }) })
    .filter({ visible: true });
}

function fullPlayerDialog(page: Page): Locator {
  return page
    .getByRole('dialog')
    .filter({ has: page.getByRole('button', { name: 'Cerrar reproductor' }) });
}

async function openAlbumAndPlay(page: Page, albumName: string): Promise<void> {
  await visibleButton(page, 'Biblioteca').click();
  await visibleButton(page, new RegExp(`^${albumName}\\b`)).click();
  await expect(page.getByRole('heading', { name: albumName })).toBeVisible();
  await visibleButton(page, 'Reproducir álbum').click();
}

async function openFullPlayer(page: Page, songTitle: string): Promise<Locator> {
  await visibleMiniPlayer(page)
    .getByRole('button', { name: new RegExp(songTitle) })
    .click();
  const dialog = fullPlayerDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

async function ensureTransportContainer(page: Page, songTitle: string): Promise<Locator> {
  const mini = visibleMiniPlayer(page);
  if ((await mini.getByRole('button', { name: 'Siguiente' }).count()) > 0) return mini;
  return openFullPlayer(page, songTitle);
}

async function waitUntilPlaying(
  getAudioState: () => Promise<AudioState>,
  minTime = 0.25,
  timeout = 10_000,
): Promise<AudioState> {
  let latest: AudioState | null = null;
  await expect
    .poll(
      async () => {
        latest = await getAudioState();
        return (
          latest.src.includes('/rest/stream') &&
          !latest.paused &&
          latest.error === null &&
          latest.currentTime >= minTime
        );
      },
      { timeout },
    )
    .toBe(true);
  return latest!;
}

test.describe('Authentication', () => {
  test('shows an error on wrong password and logs in with valid credentials', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Usuario').fill(USERS.admin.username);
    await page.getByLabel('Contraseña').fill('wrong-password');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByText(/incorrectos|error/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();

    await page.getByLabel('Usuario').fill(USERS.bob.username);
    await page.getByLabel('Contraseña').fill(USERS.bob.password);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(visibleButton(page, 'Biblioteca')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeHidden();
  });
});

test.describe('Playback', () => {
  test('plays album Alpha from Biblioteca, advances audio, and auto-advances to Alpha 2', async ({
    page,
    login,
    getAudioState,
  }) => {
    await login();
    await openAlbumAndPlay(page, 'Alpha');

    const mini = visibleMiniPlayer(page);
    await expect(mini).toContainText('Alpha 1');

    const first = await waitUntilPlaying(getAudioState, 0.4);
    await expect
      .poll(async () => {
        const s = await getAudioState();
        return !s.paused && s.error === null && s.currentTime > first.currentTime + 0.5;
      })
      .toBe(true);

    await expect
      .poll(
        async () => {
          const s = await getAudioState();
          return s.src !== first.src && !s.paused && s.error === null && s.currentTime >= 0.25;
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    await expect(mini).toContainText('Alpha 2');
  });

  test('switches tracks with next and previous controls', async ({
    page,
    login,
    getAudioState,
  }) => {
    await login();
    await openAlbumAndPlay(page, 'Alpha');
    const first = await waitUntilPlaying(getAudioState, 0.2);

    const controls = await ensureTransportContainer(page, 'Alpha 1');
    await controls.getByRole('button', { name: 'Siguiente' }).click();

    await expect(controls).toContainText('Alpha 2');
    await expect
      .poll(async () => {
        const s = await getAudioState();
        return s.src !== first.src && !s.paused && s.error === null && s.currentTime >= 0.15;
      })
      .toBe(true);

    await controls.getByRole('button', { name: 'Anterior' }).click();

    await expect(controls).toContainText('Alpha 1');
    await expect
      .poll(async () => {
        const s = await getAudioState();
        return s.src === first.src && !s.paused && s.error === null;
      })
      .toBe(true);
  });

  test('seeks within a 40-second track and continues playing', async ({
    page,
    login,
    getAudioState,
  }) => {
    await login();
    await openAlbumAndPlay(page, 'Beta');

    await expect
      .poll(async () => {
        const s = await getAudioState();
        return s.duration >= 38 && !s.paused && s.error === null && s.currentTime >= 0.15;
      })
      .toBe(true);

    const controls = await ensureTransportContainer(page, 'Beta 1');
    await controls.getByRole('slider', { name: 'Progreso de reproducción' }).fill('20');

    let afterSeek = 0;
    await expect
      .poll(async () => {
        const s = await getAudioState();
        afterSeek = s.currentTime;
        return !s.paused && s.error === null && s.currentTime >= 18 && s.currentTime <= 30;
      })
      .toBe(true);

    await expect
      .poll(async () => {
        const s = await getAudioState();
        return !s.paused && s.error === null && s.currentTime > afterSeek + 0.5;
      })
      .toBe(true);
  });

  test('browser back closes the full-screen player without leaving the app', async ({
    page,
    baseURL,
    login,
    getAudioState,
  }) => {
    await login();
    await openAlbumAndPlay(page, 'Alpha');
    await waitUntilPlaying(getAudioState, 0.25);

    const dialog = await openFullPlayer(page, 'Alpha 1');
    await expect(dialog.getByRole('button', { name: 'Cerrar reproductor' })).toBeVisible();

    await page.goBack();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Alpha' })).toBeVisible();
    expect(page.url()).toContain(baseURL!);

    const afterBack = await getAudioState();
    expect(afterBack.paused).toBe(false);
    expect(afterBack.error).toBeNull();
  });

  test('preserves the queue across reload without autoplaying', async ({
    page,
    login,
    getAudioState,
  }) => {
    await login();
    await openAlbumAndPlay(page, 'Alpha');
    const first = await waitUntilPlaying(getAudioState, 0.2);

    const controls = await ensureTransportContainer(page, 'Alpha 1');
    await controls.getByRole('button', { name: 'Siguiente' }).click();
    await expect
      .poll(async () => {
        const s = await getAudioState();
        return s.src !== first.src && !s.paused && s.error === null;
      })
      .toBe(true);

    await page.reload();

    const mini = visibleMiniPlayer(page);
    await expect(visibleButton(page, 'Biblioteca')).toBeVisible();
    await expect(mini).toContainText('Alpha 2');
    await expect(mini.getByRole('button', { name: 'Reproducir' })).toBeVisible();
    await expect(mini.getByRole('button', { name: 'Pausar' })).toHaveCount(0);

    const afterReload = await getAudioState();
    expect(afterReload.paused).toBe(true);
    expect(afterReload.currentTime).toBe(0);

    const desktopQueueBtn = mini.getByRole('button', { name: /Cola/ });
    if ((await desktopQueueBtn.count()) > 0) {
      await desktopQueueBtn.click();
    } else {
      const dialog = await openFullPlayer(page, 'Alpha 2');
      await dialog.getByRole('button', { name: 'Cola' }).click();
    }

    const queueSheet = page
      .locator('main ~ *')
      .filter({ has: page.getByRole('heading', { name: 'Cola de reproducción' }) });
    await expect(queueSheet).toBeVisible();
    await expect(queueSheet.getByText('Alpha 2')).toBeVisible();
    await expect(queueSheet.getByText('Alpha 3')).toBeVisible();
    await expect(queueSheet.getByText('Alpha 4')).toBeVisible();
    expect((await getAudioState()).paused).toBe(true);
  });
});
