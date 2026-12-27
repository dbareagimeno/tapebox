import {
  button,
  drag,
  logout,
  openAlbum,
  openFullPlayer,
  openLibrary,
  sheet,
  titles,
} from './app.ts';
import { expect, test } from './fixtures.ts';

test('reorders the queue without interrupting the music', async ({
  page,
  login,
  getAudioState,
}) => {
  await login();
  await openAlbum(page, 'Gamma');
  await button(page, 'Reproducir álbum').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.3);
  const { src } = await getAudioState();
  await openFullPlayer(page);
  await button(sheet(page, 'Ahora sonando'), 'Cola').click();
  const queue = sheet(page, 'Cola de reproducción');
  const rows = queue.getByRole('listitem');
  expect(await titles(rows)).toEqual(['Gamma 2', 'Gamma 3']);
  await drag(page, button(queue, 'Mover Gamma 3'), button(queue, 'Mover Gamma 2'));
  await expect.poll(() => titles(rows)).toEqual(['Gamma 3', 'Gamma 2']);
  expect(await getAudioState()).toMatchObject({ src, paused: false });
});

test('plays all the songs of an artist from the oldest album', async ({
  page,
  login,
  getAudioState,
}) => {
  await login();
  await openLibrary(page, 'Artistas');
  await button(page, /^Ada/).click();
  await expect(page.getByRole('main')).toContainText('7 pistas');
  await button(page, 'Reproducir artista').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.2);
  await expect(button(page, 'Abrir reproductor: Alpha 1')).toBeVisible();
});

test('sorts and filters the albums', async ({ page, login }) => {
  await login();
  await openLibrary(page, 'Álbumes');
  const albums = page.getByRole('main').getByRole('button', { name: /^(Alpha|Beta|Gamma)/ });
  const names = async () =>
    (await albums.allInnerTexts()).map((text) => text.trim().split('\n')[0] ?? '');
  await expect.poll(names).toEqual(['Alpha', 'Beta', 'Gamma']);
  await page.getByLabel('Ordenar por').selectOption('Año');
  await expect.poll(names).toEqual(['Gamma', 'Beta', 'Alpha']);
  await page.getByLabel('Género').selectOption('Rock');
  await expect.poll(names).toEqual(['Gamma', 'Alpha']);
  await page.getByLabel('Década').selectOption('1990–1999');
  await expect.poll(names).toEqual(['Alpha']);
  await page.reload();
  await expect.poll(names).toEqual(['Alpha']);
});

test('remembers the searches that were useful', async ({ page, login }) => {
  await login();
  await button(page, 'Buscar').click();
  const box = page.getByRole('searchbox');
  await box.fill('gam');
  await button(page.getByRole('main'), /^Gamma Boris/).click();
  await expect(page.getByRole('heading', { name: 'Gamma', level: 1 })).toBeVisible();
  await button(page, 'Buscar').click();
  await box.fill('');
  await button(page, 'gam').click();
  await expect(box).toHaveValue('gam');
});

test('saves data, and can still seek and go on to the next song', async ({
  page,
  login,
  getAudioState,
}) => {
  await login();
  await button(page, 'Ajustes').click();
  await page.getByLabel(/^Ahorro de datos/).check();
  await button(page, 'Cerrar').click();
  await openAlbum(page, 'Beta');
  await button(page, 'Reproducir álbum').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.3);
  expect((await getAudioState()).src).toContain('format=mp3');

  await openFullPlayer(page);
  const slider = page.getByLabel('Progreso de reproducción').filter({ visible: true }).last();
  await slider.fill('20');
  await expect
    .poll(async () => {
      const { currentTime, paused, error } = await getAudioState();
      return !paused && !error && currentTime > 20.3 && currentTime < 30;
    })
    .toBe(true);

  // Prepared beforehand, so its duration is known from the start
  await button(sheet(page, 'Ahora sonando'), 'Siguiente').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.3);
  const { duration, src } = await getAudioState();
  expect(src).toContain('format=mp3');
  expect(Math.round(duration)).toBe(40);
});

test('turns the music off when the song ends', async ({ page, login, getAudioState }) => {
  await login();
  await openAlbum(page, 'Alpha');
  await button(page, 'Reproducir álbum').click();
  await openFullPlayer(page);
  const player = sheet(page, 'Ahora sonando');
  await button(player, /^Temporizador/).click();
  await button(page, 'Al acabar la canción').click();
  await expect(sheet(page, 'Apagar la música')).toHaveCount(0);
  await expect(player).toContainText('Alpha 2', { timeout: 15_000 });
  expect((await getAudioState()).paused).toBe(true);
  await button(player, 'Reproducir').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.2);
});

test('continues on another device', async ({ page, login, browser }, info) => {
  // Its own user: the playback saved on the server is one per account
  const user = { username: `dj-${info.project.name}${info.retry}`, password: 'password' };
  await login('admin');
  await page.evaluate(async (newUser) => {
    const body = JSON.stringify({ username: 'admin', password: 'password' });
    const headers = { 'content-type': 'application/json' };
    const res = await fetch('/auth/login', { method: 'POST', headers, body });
    const { token } = (await res.json()) as { token: string };
    await fetch('/api/user', {
      method: 'POST',
      headers: { ...headers, 'x-nd-authorization': `Bearer ${token}` },
      body: JSON.stringify({
        userName: newUser.username,
        name: newUser.username,
        password: newUser.password,
        isAdmin: false,
      }),
    });
  }, user);
  await logout(page);
  await login(user);
  await openAlbum(page, 'Gamma');
  await button(page, 'Reproducir álbum').click();
  const saved = page.waitForResponse(
    (res) =>
      res.url().includes('savePlayQueueByIndex') &&
      (res.request().postData() ?? '').includes('currentIndex=1'),
  );
  await button(page, /Gamma 2/).click();
  await saved;

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const other = await context.newPage();
  await other.goto('/');
  await other.getByLabel('Usuario').fill(user.username);
  await other.getByLabel('Contraseña').fill(user.password);
  await other.getByRole('button', { name: 'Entrar' }).click();
  await button(other, 'Seguir con Gamma 2').click();
  await expect(other.getByText('Seguir donde lo dejaste')).toHaveCount(0);
  await expect
    .poll(() => other.evaluate(() => document.querySelector('audio')?.currentTime ?? 0))
    .toBeGreaterThan(0.2);
  await context.close();
});

test('is controlled with the keyboard @desktop and remembers the volume', async ({
  page,
  login,
  getAudioState,
}) => {
  await login();
  await openAlbum(page, 'Beta');
  // Clicking a song leaves the focus on it: space must pause, not start it again
  await button(page, /Beta 1/).click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.5);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await getAudioState()).paused).toBe(true);
  expect((await getAudioState()).currentTime).toBeGreaterThan(0.5);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(10);

  await page.getByLabel('Volumen').fill('0.3');
  const volume = () => page.evaluate(() => document.querySelector('audio')?.volume);
  await expect.poll(volume).toBeCloseTo(0.3);
  await page.reload();
  await expect.poll(volume).toBeCloseTo(0.3);
  await button(page, 'Silenciar').click();
  await expect.poll(volume).toBe(0);
});

test('plays a random mix, and another one after it', async ({ page, login, getAudioState }) => {
  await login();
  await button(page, /^Mezcla aleatoria Con/).click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.2);
  await button(page, 'Preparar otra mezcla').click();
  await button(page, /^Mezcla aleatoria Con/).click();
  await expect.poll(async () => (await getAudioState()).paused).toBe(false);
  await expect(page.getByRole('heading', { name: 'Descubrir álbumes' })).toBeVisible();
});

test('starts a radio from a song and shows its lyrics', async ({ page, login, getAudioState }) => {
  await login();
  await openAlbum(page, 'Beta');
  await button(page, 'Más opciones').click();
  await button(page, 'Iniciar radio').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.2);
  await openFullPlayer(page);
  const player = sheet(page, 'Ahora sonando');
  await button(player, 'Letra').click();
  await expect(player).toContainText('No hay letra disponible');
  await button(player, 'Beta').click();
  await expect(player).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Beta', level: 1 })).toBeVisible();
});

test('finds the library as it was left when coming back', async ({ page, login }) => {
  await login();
  await openLibrary(page, 'Artistas');
  await page.getByLabel('Filtrar artistas').fill('bor');
  const main = page.getByRole('main');
  await expect(button(main, /^Ada/)).toHaveCount(0);
  await button(main, /^Boris/).click();
  await button(page, 'Añadir a favoritos').click();
  await button(page, 'Volver').click();
  await expect(page.getByLabel('Filtrar artistas')).toHaveValue('bor');
  await button(page, 'Favoritos').click();
  await button(main, /^Boris/).click();
  await button(page, 'Quitar de favoritos').click();

  await openLibrary(page, 'Álbumes');
  await page.getByLabel('Filtrar álbumes').fill('nothing');
  await expect(main).toContainText('Ningún álbum');
  await button(page, 'Limpiar filtros').click();
  await expect(button(main, /^Gamma/)).toBeVisible();
});

test('scrolls back to the same place', async ({ page, login }) => {
  await login();
  await page.setViewportSize({ width: 390, height: 400 });
  await openLibrary(page, 'Álbumes');
  const card = button(page.getByRole('main'), /^Gamma/);
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, 150));
  const top = await page.evaluate(() => window.scrollY);
  expect(top).toBeGreaterThan(50);
  await card.click();
  await expect(page.getByRole('heading', { name: 'Gamma', level: 1 })).toBeVisible();
  await button(page, 'Volver').click();
  await expect(card).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
});

test('narrows a search down, ready to type from the start', async ({ page, login }) => {
  await login();
  await button(page, 'Buscar').click();
  const box = page.getByRole('searchbox');
  await expect(box).toBeFocused();
  await box.fill('ada');
  const main = page.getByRole('main');
  await button(main, /^Ver todas las canciones/).click();
  await expect(button(main, 'Canciones')).toHaveAttribute('aria-pressed', 'true');
  await expect(main.getByRole('heading', { name: 'Álbumes' })).toHaveCount(0);
  await button(main, 'Artistas').click();
  await button(main, /^Ada/).click();
  await expect(page.getByRole('heading', { name: 'Ada', level: 1 })).toBeVisible();
  await button(page, 'Volver').click();
  await expect(button(main, 'Artistas')).toHaveAttribute('aria-pressed', 'true');
  await expect(box).not.toBeFocused();
});

test('goes back to a song that already played', async ({ page, login }) => {
  await login();
  await openAlbum(page, 'Gamma');
  await button(page, /Gamma 3/).click();
  await openFullPlayer(page);
  await button(sheet(page, 'Ahora sonando'), 'Cola').click();
  const queue = sheet(page, 'Cola de reproducción');
  await button(queue, 'Anteriores (2)').click();
  await button(queue, /^Gamma 1/).click();
  await expect(queue).toContainText('A continuación (2)');
});

test('plays an album from its cover @desktop', async ({ page, login, getAudioState }) => {
  await login();
  await openLibrary(page, 'Álbumes');
  await button(page.getByRole('main'), /^Gamma/).hover();
  await button(page, 'Reproducir Gamma').click();
  await expect.poll(async () => (await getAudioState()).currentTime).toBeGreaterThan(0.2);
  await expect(page.getByRole('heading', { name: 'Tu biblioteca' })).toBeVisible();
});
