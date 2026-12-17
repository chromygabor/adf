import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const adfRoot = join(import.meta.dirname, '..');
const adfBin = join(adfRoot, 'bin/adf.ts');
const SKILL_LINK = '.claude/skills/adf-plan';

// Feljegyzi, mivel és honnan hívták, aztán azt teszi, amit a FAKE_* változók kérnek.
const FAKE_CLAUDE = `#!${process.execPath}
const { renameSync, writeFileSync } = require('node:fs');
const { FAKE_LOG, FAKE_WRITE, FAKE_EXIT, FAKE_WAIT } = process.env;
const finish = () => {
  if (FAKE_WRITE) writeFileSync(FAKE_WRITE, 'az ál-claude írta\\n');
  process.exit(Number(FAKE_EXIT ?? 0));
};
if (FAKE_WAIT === 'finish') process.on('SIGINT', () => setTimeout(finish, 100));
if (FAKE_WAIT) setInterval(() => {}, 1000);
// Átnevezéssel kerül a helyére, hogy a teszt ne olvashasson félig megírt fájlt.
writeFileSync(FAKE_LOG + '.tmp', JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));
renameSync(FAKE_LOG + '.tmp', FAKE_LOG);
if (!FAKE_WAIT) finish();
`;

function setup(t: TestContext) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'adf-test-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const project = join(base, 'próba projekt');
  const bin = join(base, 'bin');
  const log = join(base, 'claude.json');

  mkdirSync(join(project, '.claude/skills'), { recursive: true });
  symlinkSync(join(adfRoot, 'skills/adf-plan'), join(project, SKILL_LINK));
  mkdirSync(bin);
  writeFileSync(join(bin, 'claude'), FAKE_CLAUDE);
  chmodSync(join(bin, 'claude'), 0o755);

  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, encoding: 'utf8' });
  git('init', '-q', '-b', 'master');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'kezdet');
  const gitState = () =>
    git('for-each-ref') + git('worktree', 'list', '--porcelain') + git('symbolic-ref', 'HEAD') + git('diff', '--cached');

  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_LOG: log };
  return {
    base,
    project,
    log,
    env,
    inProject: (...parts: string[]) => join(project, ...parts),
    plan: (name: string) => join(project, 'docs/features', name, 'plan.md'),
    claudeCall: () =>
      existsSync(log) ? (JSON.parse(readFileSync(log, 'utf8')) as { args: string[]; cwd: string }) : undefined,
    // Minden futás után ellenőrzi, hogy nem lett új branch, worktree vagy commit, és nincs commitra előkészített fájl.
    adf: (args: string[], options: { cwd?: string; env?: Record<string, string> } = {}) => {
      const before = gitState();
      const result = spawnSync(process.execPath, [adfBin, 'feature:start', ...args], {
        cwd: options.cwd ?? project,
        env: { ...env, ...options.env },
        encoding: 'utf8',
      });
      assert.equal(gitState(), before);
      return result;
    },
  };
}

test('siker: a claude a projekt gyökeréből, a várt paraméterekkel indul, és a terv a helyére kerül', (t) => {
  const p = setup(t);
  const sub = p.inProject('apps/web');
  mkdirSync(sub, { recursive: true });

  const result = p.adf(['jegyzet-kereses'], { cwd: sub, env: { FAKE_WRITE: 'docs/features/jegyzet-kereses/plan.md' } });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.claudeCall(), {
    args: ['/adf-plan jegyzet-kereses', '--remote-control', 'próba projekt/feature/jegyzet-kereses', '--add-dir', adfRoot],
    cwd: p.project,
  });
  assert.ok(existsSync(p.plan('jegyzet-kereses')));
  assert.match(result.stdout, /A terv itt van: docs\/features\/jegyzet-kereses\/plan\.md/);
  assert.match(result.stdout, /pnpm adf feature:start jegyzet-kereses/);
  assert.doesNotMatch(result.stdout, /már van terv/);
});

test('a plan.md megléte dönt, nem a claude kilépési kódja', (t) => {
  const p = setup(t);
  const withPlan = p.adf(['a'], { env: { FAKE_WRITE: 'docs/features/a/plan.md', FAKE_EXIT: '3' } });
  assert.equal(withPlan.status, 0);
  assert.match(withPlan.stdout, /A terv itt van/);

  const withoutPlan = p.adf(['b'], { env: { FAKE_EXIT: '3' } });
  assert.equal(withoutPlan.status, 0);
  assert.match(withoutPlan.stdout, /Nem készült terv/);
});

test('hibás névnél kiírja a szabályt, nem hoz létre semmit, és a claude nem indul el', (t) => {
  const p = setup(t);
  const bad = [['kérés'], ['Jegyzet'], ['jegyzet kereses'], ['../x'], [''], ['a', 'b'], [], ['-a'], ['a-'], ['a--b'], ['a\n']];
  for (const args of bad) {
    const result = p.adf(args);
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.match(result.stderr, /Például: pnpm adf feature:start jegyzet-kereses/);
  }
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(p.inProject('docs')));
});

test('a meglévő plan.md-t folytatja, és nem nyúl hozzá', (t) => {
  const p = setup(t);
  const original = Buffer.from('régi terv\r\nsorvége nélkül \u{1F4DD}');
  mkdirSync(p.inProject('docs/features/regi'), { recursive: true });
  writeFileSync(p.plan('regi'), original);

  const result = p.adf(['regi']);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /már van terv[\s\S]*A terv itt van/);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan regi');
  assert.deepEqual(readFileSync(p.plan('regi')), original);
});

test('a folytatásról szóló üzenet már a beszélgetés előtt megjelenik', async (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/features/regi'), { recursive: true });
  writeFileSync(p.plan('regi'), 'terv');
  const { output, interrupt } = await startAndWait(t, p, 'regi', { FAKE_WAIT: 'finish' });
  assert.match(output(), /már van terv/);
  await interrupt();
});

test('hiányzó claude: hiba, nem marad üres mappa, a meglévő terv megmarad', (t) => {
  const p = setup(t);
  const bin = join(p.base, 'csak-git');
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, 'node'));
  symlinkSync(execFileSync('which', ['git'], { encoding: 'utf8' }).trim(), join(bin, 'git'));

  const result = p.adf(['uj'], { env: { PATH: bin } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Nem található a claude parancs/);
  assert.ok(!existsSync(p.inProject('docs')));

  mkdirSync(p.inProject('docs/features/regi'), { recursive: true });
  writeFileSync(p.plan('regi'), 'terv');
  assert.equal(p.adf(['regi'], { env: { PATH: bin } }).status, 1);
  assert.equal(readFileSync(p.plan('regi'), 'utf8'), 'terv');
});

test('terv nélküli kilépésnél csak az üres mappát távolítja el', (t) => {
  const p = setup(t);
  assert.equal(p.adf(['ures']).status, 0);
  assert.ok(!existsSync(p.inProject('docs')), 'az adf által létrehozott szülőmappa sem marad ott');

  // Ami már előtte is megvolt, az a feature mappáján kívül üresen is megmarad.
  mkdirSync(p.inProject('docs/features'), { recursive: true });
  p.adf(['ures']);
  assert.ok(!existsSync(p.inProject('docs/features/ures')));
  assert.ok(existsSync(p.inProject('docs/features')));

  const result = p.adf(['jegyzetes'], { env: { FAKE_WRITE: 'docs/features/jegyzetes/research.md' } });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Nem készült terv/);
  assert.ok(existsSync(p.inProject('docs/features/jegyzetes/research.md')));
});

test('hiányzó vagy rossz helyre mutató skill-linknél hibát ad, és nem hoz létre semmit', (t) => {
  const p = setup(t);
  const check = () => {
    const result = p.adf(['uj']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Nem található a tervező skill: \.claude\/skills\/adf-plan\/SKILL\.md/);
    assert.equal(p.claudeCall(), undefined);
    assert.ok(!existsSync(p.inProject('docs')));
  };
  unlinkSync(p.inProject(SKILL_LINK));
  check();
  symlinkSync('../../nincs-ilyen', p.inProject(SKILL_LINK));
  check();
});

test('git-repón kívül hibát ad, és nem hoz létre semmit', (t) => {
  const p = setup(t);
  const outside = join(p.base, 'kint');
  mkdirSync(outside);
  const result = p.adf(['uj'], { cwd: outside });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /nincs git-repóban/);
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(join(outside, 'docs')));
});

test('Ctrl+C után az adf megvárja a claude-ot, és utána a szokásos módon fejezi be', async (t) => {
  const p = setup(t);
  // A claude elkapja a Ctrl+C-t, ír még egy tervet, és hibakóddal lép ki.
  const saved = await startAndWait(t, p, 'mentett', {
    FAKE_WAIT: 'finish',
    FAKE_WRITE: 'docs/features/mentett/plan.md',
    FAKE_EXIT: '130',
  });
  assert.deepEqual(await saved.interrupt(), [0, null]);
  assert.match(saved.output(), /A terv itt van/);

  // A claude-ot leállítja a Ctrl+C.
  rmSync(p.log);
  const killed = await startAndWait(t, p, 'megszakitott', { FAKE_WAIT: 'die' });
  assert.deepEqual(await killed.interrupt(), [0, null]);
  assert.match(killed.output(), /Nem készült terv/);
  assert.ok(!existsSync(p.inProject('docs/features/megszakitott')));
});

// Saját folyamatcsoportban indítja az adf-et, és megvárja, amíg az ál-claude fut. A Ctrl+C
// a terminálban az egész csoportnak szól, ezért az interrupt() is mindkettőnek küldi.
async function startAndWait(t: TestContext, p: ReturnType<typeof setup>, name: string, env: Record<string, string>) {
  const child = spawn(process.execPath, [adfBin, 'feature:start', name], {
    cwd: p.project,
    env: { ...p.env, ...env },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const group = -child.pid!;
  t.after(() => {
    try {
      process.kill(group, 'SIGKILL');
    } catch {
      // Már kilépett.
    }
  });
  let text = '';
  child.stdout.on('data', (chunk) => (text += chunk));
  child.stderr.on('data', (chunk) => (text += chunk));
  for (let i = 0; !p.claudeCall(); i++) {
    assert.ok(i < 200, `az ál-claude nem indult el: ${text}`);
    await sleep(25);
  }
  return {
    output: () => text,
    interrupt: () => {
      const closed = once(child, 'close');
      process.kill(group, 'SIGINT');
      return closed;
    },
  };
}
