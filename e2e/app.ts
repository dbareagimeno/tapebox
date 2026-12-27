import { expect, type Locator, type Page } from '@playwright/test';

/** The mobile and desktop versions of some controls coexist, with one hidden. */
export function button(scope: Page | Locator, name: string | RegExp): Locator {
  return scope
    .getByRole('button', { name, exact: typeof name === 'string' })
    .filter({ visible: true })
    .first();
}

export const sheet = (page: Page, name: string | RegExp): Locator =>
  page.getByRole('dialog', { name });

export async function openLibrary(page: Page, tab: string): Promise<void> {
  await button(page, 'Biblioteca').click();
  await button(page, tab).click();
}

export async function openAlbum(page: Page, name: string): Promise<void> {
  await openLibrary(page, 'Álbumes');
  await button(page.getByRole('main'), new RegExp(`^${name}`)).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

export async function openFullPlayer(page: Page): Promise<void> {
  await button(page, /^Abrir reproductor/).click();
  await expect(sheet(page, 'Ahora sonando')).toBeVisible();
}

export async function logout(page: Page): Promise<void> {
  await button(page, 'Inicio').click();
  await button(page, 'Ajustes').click();
  await button(sheet(page, 'Ajustes'), 'Cerrar sesión').click();
}

/** Selects every song of the open album and adds them to a new playlist. */
export async function createPlaylist(page: Page, album: string, name: string): Promise<void> {
  await openAlbum(page, album);
  await button(page, 'Seleccionar').click();
  await button(page, 'Seleccionar todas').click();
  await button(page, 'Añadir a una playlist (selección)').click();
  await page.getByPlaceholder('Nueva playlist').fill(name);
  await button(page, 'Crear').click();
  await expect(page.getByRole('status')).toContainText(name);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export async function openPlaylist(page: Page, name: string): Promise<void> {
  await openLibrary(page, 'Playlists');
  await button(page.getByRole('main'), new RegExp(`^${name}`)).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

/** Titles of the songs in a list, in order. */
export async function titles(scope: Locator): Promise<string[]> {
  const texts = await scope.allInnerTexts();
  return texts.map((text) => /(Alpha|Beta|Gamma) \d/.exec(text)?.[0] ?? text);
}

/** Drags with the mouse in small steps, as the list reacts while moving. */
export async function drag(page: Page, from: Locator, to: Locator): Promise<void> {
  await from.hover(); // waits for the sheet to stop moving
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (!start || !end) throw new Error('Nothing to drag');
  const x = start.x + start.width / 2;
  await page.mouse.move(x, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, end.y + end.height / 2, { steps: 12 });
  await page.mouse.up();
}
