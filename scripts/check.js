import { spawn } from 'node:child_process';

/** Everything a change must pass, here and in CI. They do not depend on each other. */
const CHECKS = [
  ['check:lockfile'],
  ['check:format'],
  ['check:types'],
  ['check:lint'],
  ['check:layers'],
  ['check:unused'],
  ['test'],
  ['build', 'check:size'],
];

function run(script) {
  return new Promise((resolve) => {
    let output = '';
    const child = spawn('npm', ['run', '--silent', script], { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      process.stdout.write(code === 0 ? `✓ ${script}\n` : `✗ ${script}\n${output}\n`);
      if (code !== 0) process.exitCode = 1;
      resolve(code === 0);
    });
  });
}

await Promise.all(
  CHECKS.map(async (scripts) => {
    for (const script of scripts) if (!(await run(script))) return;
  }),
);
