import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { run } from '../src/cli.ts';

const root = join(import.meta.dirname, '..');

test('a hello a tool és a hívó projekt helyét is kiírja', () => {
  const cwd = realpathSync(tmpdir());
  const out = execFileSync(join(root, 'bin/adf.ts'), ['hello'], { cwd, encoding: 'utf8' });
  assert.match(out, /Hello World!/);
  assert.ok(out.includes(`az adf helye: ${root}`));
  assert.ok(out.includes(`innen hívtad: ${cwd}`));
});

test('a --version a verziót és a helyet írja ki', async () => {
  assert.deepEqual(await run(['--version'], '/'), { exitCode: 0, output: `0.1.0 (${root})` });
});

test('ismeretlen parancsnál hibával áll meg', async () => {
  const result = await run(['nincs-ilyen'], '/');
  assert.equal(result.exitCode, 1);
  assert.match(result.error ?? '', /Ismeretlen parancs: nincs-ilyen/);
});

test('a régi feature:start név ismeretlen parancs, alias nincs', async () => {
  const result = await run(['feature:start'], '/');
  assert.equal(result.exitCode, 1);
  assert.match(result.error ?? '', /^Ismeretlen parancs: feature:start\n/);
  // A súgóban már csak az új név szerepel.
  assert.match(result.error ?? '', /\n {2}plan:start \[név\]/);
  assert.doesNotMatch((result.error ?? '').split('\n').slice(1).join('\n'), /feature:start/);
});
