import type { TestInfo } from '@playwright/test';
import {
  button,
  createPlaylist,
  drag,
  logout,
  openAlbum,
  openPlaylist,
  sheet,
  titles,
} from './app.ts';
import { expect, test } from './fixtures.ts';

// The server is shared by every test and project
const unique = (name: string, info: TestInfo) =>
  `${name} ${info.project.name}${info.retry}-${info.repeatEachIndex}`;

test('creates, edits, shares and deletes a playlist', async ({ page, login }, info) => {
  const name = unique('Mix', info);
  const renamed = unique('Renamed', info);
  await login();
  await createPlaylist(page, 'Beta', name);
  await openPlaylist(page, name);

  await button(page, 'Editar playlist').click();
  const editor = sheet(page, 'Editar playlist');
  const rows = editor.getByRole('listitem');
  expect(await titles(rows)).toEqual(['Beta 1', 'Beta 2', 'Beta 3']);
  await drag(page, button(editor, 'Mover Beta 3'), button(editor, 'Mover Beta 1'));
  await expect.poll(() => titles(rows)).toEqual(['Beta 3', 'Beta 1', 'Beta 2']);
  // Right after dropping something, clicks are ignored for a moment
  await expect(async () => {
    await button(editor, 'Quitar de la playlist: Beta 1').click({ timeout: 500 });
    await expect(rows).toHaveCount(2, { timeout: 500 });
  }).toPass();
  await editor.getByLabel('Nombre').fill(renamed);
  await editor.getByLabel('Compartida').check();
  await button(editor, 'Guardar').click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('heading', { name: renamed, level: 1 })).toBeVisible();

  // What the server has, not what the screen remembers
  await page.reload();
  await expect(page.getByRole('heading', { name: renamed, level: 1 })).toBeVisible();
  const songs = page.getByRole('main').getByRole('button', { name: /^Beta \d/ });
  await expect.poll(() => titles(songs)).toEqual(['Beta 3', 'Beta 2']);
  await expect(page.getByRole('main')).toContainText('compartida');

  await button(page, 'Eliminar playlist').click();
  await button(sheet(page, '¿Eliminar la playlist?'), 'Eliminar').click();
  await expect(page.getByRole('status')).toContainText('eliminada');
  await expect(page.getByRole('heading', { name: 'Tu biblioteca' })).toBeVisible();
  await expect(button(page.getByRole('main'), new RegExp(`^${renamed}`))).toHaveCount(0);
});

test('someone else can play a shared playlist but not change it', async ({ page, login }, info) => {
  const name = unique('Shared', info);
  await login('admin');
  await createPlaylist(page, 'Beta', name);
  await openPlaylist(page, name);
  await button(page, 'Editar playlist').click();
  await page.getByLabel('Compartida').check();
  await button(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await logout(page);
  await login('bob');
  await openPlaylist(page, name);
  await expect(page.getByRole('main')).toContainText('de admin');
  await expect(button(page, 'Reproducir playlist')).toBeEnabled();
  await expect(button(page, 'Editar playlist')).toHaveCount(0);
  await expect(button(page, 'Eliminar playlist')).toHaveCount(0);
  await button(page, 'Más opciones').click();
  await expect(button(page, 'Añadir a la cola')).toBeVisible();
  await expect(button(page, 'Quitar de esta playlist')).toHaveCount(0);
  // Nor is it offered as a place to add songs
  await button(page, 'Añadir a una playlist').click();
  await expect(page.getByPlaceholder('Nueva playlist')).toBeVisible();
  await expect(sheet(page, /Añadir/).getByRole('button', { name })).toHaveCount(0);
});

test('warns about songs that were already in the playlist', async ({ page, login }, info) => {
  const name = unique('Twice', info);
  await login();
  await createPlaylist(page, 'Beta', name);
  await openAlbum(page, 'Beta');
  await button(page, 'Más opciones del álbum').click();
  await button(page, 'Añadir a una playlist').click();
  const picker = sheet(page, /Añadir 3 canciones/);
  await picker.getByRole('button', { name }).click();
  await expect(picker).toContainText('3 de 3 canciones ya están');
  await button(picker, 'Añadir todas').click();
  await expect(page.getByRole('status')).toContainText('3 canciones añadidas');
  await openPlaylist(page, name);
  await expect(page.getByRole('main')).toContainText('6 pistas');
});

test('removes several songs at once', async ({ page, login }, info) => {
  const name = unique('Trim', info);
  await login();
  await createPlaylist(page, 'Beta', name);
  await openPlaylist(page, name);
  const main = page.getByRole('main');
  await button(main, 'Seleccionar').click();
  await button(main, /^Beta 1/).click();
  await button(main, /^Beta 3/).click();
  await button(page, 'Quitar de la playlist (selección)').click();
  await expect(page.getByRole('status')).toContainText('2 canciones quitadas');
  await expect(main).toContainText('1 pista');
  await expect
    .poll(() => titles(main.getByRole('button', { name: /^Beta \d/ })))
    .toEqual(['Beta 2']);
});

test('asks before losing changes to a playlist', async ({ page, login }, info) => {
  const name = unique('Draft', info);
  await login();
  await createPlaylist(page, 'Beta', name);
  await openPlaylist(page, name);
  await button(page, 'Editar playlist').click();
  const editor = sheet(page, 'Editar playlist');
  await editor.getByLabel('Nombre').fill('Other');
  await button(editor, 'Cerrar').click();
  const question = sheet(page, '¿Descartar los cambios?');
  await button(question, 'Cancelar').click();
  await expect(question).toHaveCount(0);
  await expect(editor.getByLabel('Nombre')).toHaveValue('Other');
  await button(editor, 'Cerrar').click();
  await button(question, 'Descartar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
});
