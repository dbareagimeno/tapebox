import { cruise, type ICruiseResult, type IFlattenedRuleSet } from 'dependency-cruiser';
import { ESLint } from 'eslint';
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../.dependency-cruiser.js';

/**
 * The rules of the architecture live in eslint.config.js and
 * .dependency-cruiser.js. A rule that silently stops matching protects nothing,
 * so here each one has to catch a violation written on purpose.
 */

async function brokenDependencyRules(cwd: string): Promise<string[]> {
  const ruleSet = { forbidden: config.forbidden } as IFlattenedRuleSet;
  const { output } = await cruise(['src'], {
    baseDir: cwd,
    validate: true,
    ruleSet,
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { extensions: ['.ts', '.tsx'] },
  });
  const { violations } = (output as ICruiseResult).summary;
  return [...new Set(violations.map((violation) => violation.rule.name))].sort();
}

describe('dependencies between layers', () => {
  let project: string;

  beforeAll(async () => {
    // Temporary folders are links on macOS, which would look like leaving the project
    project = await mkdtemp(path.join(await realpath(tmpdir()), 'tapebox-architecture-'));
  });
  afterAll(() => rm(project, { recursive: true, force: true }));

  const VIOLATIONS: [rule: string, file: string, imported: string][] = [
    ['layer-domain', 'src/domain/bad.ts', 'src/platform/x.ts'],
    ['layer-platform', 'src/platform/bad.ts', 'src/api/x.ts'],
    ['layer-api', 'src/api/bad.ts', 'src/player/x.ts'],
    ['layer-player', 'src/player/bad.ts', 'src/state/x.ts'],
    ['layer-state', 'src/state/bad.ts', 'src/components/x.ts'],
    ['layer-components', 'src/components/bad.ts', 'src/views/x.ts'],
    ['layer-views', 'src/views/bad.ts', 'src/app/x.ts'],
    ['player-without-network', 'src/player/bad.ts', 'src/api/x.ts'],
    ['ui-without-platform', 'src/components/bad.ts', 'src/platform/x.ts'],
    ['core-without-react', 'src/player/bad.ts', 'node_modules/react/index.ts'],
    ['core-without-ui', 'src/player/bad.test.ts', 'src/state/x.ts'],
    ['core-without-ui', 'src/domain/bad.ts', 'src/domain/x.tsx'],
    ['known-folder-used', 'src/domain/bad.ts', 'src/utils/x.ts'],
    ['known-folder', 'src/utils/bad.ts', 'src/domain/x.ts'],
    ['no-test-imports', 'src/domain/bad.ts', 'src/domain/x.test.ts'],
  ];

  it.each(VIOLATIONS)('%s rejects %s importing %s', async (rule, file, imported) => {
    const cwd = await mkdtemp(path.join(project, rule));
    for (const name of [file, imported]) {
      await mkdir(path.join(cwd, path.dirname(name)), { recursive: true });
    }
    const relative = path.relative(path.dirname(file), imported).replace(/\.tsx?$/, '');
    const target = relative.startsWith('.') ? relative : `./${relative}`;
    await writeFile(path.join(cwd, imported), 'export const x = 1;\n');
    await writeFile(path.join(cwd, file), `export { x } from '${target}';\n`);
    expect(await brokenDependencyRules(cwd)).toContain(rule);
  });

  it('rejects circular dependencies and unused files', async () => {
    const cwd = path.join(project, 'circular');
    await mkdir(path.join(cwd, 'src/domain'), { recursive: true });
    await writeFile(path.join(cwd, 'src/domain/a.ts'), "export { b } from './b';\n");
    await writeFile(
      path.join(cwd, 'src/domain/b.ts'),
      "export { a } from './a';\nexport const b = 1;\n",
    );
    await writeFile(path.join(cwd, 'src/domain/orphan.ts'), 'export const c = 1;\n');
    expect(await brokenDependencyRules(cwd)).toEqual(['no-circular', 'no-orphans']);
  });
});

describe('code that is only allowed in one place', () => {
  // The rules under test do not need types, which would require real files
  const eslint = new ESLint({
    overrideConfig: [
      { languageOptions: { parserOptions: { projectService: false, project: null } } },
    ],
    ruleFilter: ({ ruleId }) => ruleId.startsWith('no-restricted-') || ruleId === 'max-lines',
  });

  async function brokenRules(filePath: string, code: string): Promise<(string | null)[]> {
    const [result] = await eslint.lintText(code, { filePath });
    return (result?.messages ?? []).map((message) => message.ruleId);
  }

  it.each([
    ['a second <audio>', 'src/views/Bad.tsx', 'export const Bad = () => <audio />;'],
    ['an Audio object', 'src/player/bad.ts', 'export const a = new Audio();'],
    ['an audio element', 'src/player/bad.ts', "export const a = document.createElement('audio');"],
    ['a service worker', 'src/app/bad.ts', "void navigator.serviceWorker.register('/sw.js');"],
  ])('rejects %s', async (_, file, code) => {
    expect(await brokenRules(file, code)).toEqual(['no-restricted-syntax']);
  });

  it.each([
    ['Web Audio', 'src/player/bad.ts', 'export const a = new AudioContext();'],
    ['Web Audio, even in the platform', 'src/platform/bad.ts', 'export const a = AudioContext;'],
    ['requests outside the api', 'src/state/bad.ts', "void fetch('/rest/ping');"],
    ['storage outside the platform', 'src/state/bad.ts', 'localStorage.clear();'],
    ['the browser in the domain', 'src/domain/bad.ts', 'export const a = window;'],
  ])('rejects %s', async (_, file, code) => {
    expect(await brokenRules(file, code)).toEqual(['no-restricted-globals']);
  });

  it.each([
    ['requests through window', 'src/state/bad.ts', "void window.fetch('/rest/ping');"],
    ['storage through globalThis', 'src/player/bad.ts', 'globalThis.localStorage.clear();'],
    ['Web Audio through window', 'src/platform/bad.ts', 'new window.AudioContext();'],
  ])('rejects %s', async (_, file, code) => {
    expect(await brokenRules(file, code)).toEqual(['no-restricted-properties']);
  });

  it.each(['new WebSocket("ws://x");', 'sessionStorage.clear();', 'new AudioContext();'])(
    'also rejects %s in the domain',
    async (code) => {
      expect(await brokenRules('src/domain/bad.ts', code)).toEqual(['no-restricted-globals']);
    },
  );

  it('rejects the clock in the domain', async () => {
    expect(await brokenRules('src/domain/bad.ts', 'export const a = new Date();')).toEqual([
      'no-restricted-syntax',
    ]);
    expect(await brokenRules('src/domain/bad.ts', 'export const a = Date.now();')).toEqual([
      'no-restricted-properties',
    ]);
  });

  it('rejects files that grow too much', async () => {
    const code = Array.from({ length: 351 }, (_, i) => `export const v${i} = ${i};`).join('\n');
    expect(await brokenRules('src/domain/bad.ts', code)).toEqual(['max-lines']);
  });

  it('allows each thing in its place', async () => {
    expect(await brokenRules('src/api/client.ts', "void fetch('/rest/ping');")).toEqual([]);
    expect(await brokenRules('src/platform/storage.ts', 'localStorage.clear();')).toEqual([]);
    expect(
      await brokenRules('src/state/PlayerContext.tsx', 'export const A = () => <audio />;'),
    ).toEqual([]);
  });
});
