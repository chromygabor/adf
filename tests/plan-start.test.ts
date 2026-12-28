import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { inTerminal as terminal } from './terminal.ts';

const adfRoot = join(import.meta.dirname, '..');
const adfBin = join(adfRoot, 'bin/adf.ts');
const SKILL_LINK = '.claude/skills/adf-plan';
const REVIEW_SKILL_LINK = '.claude/skills/adf-plan-review';
const RENUMBER_SKILL_LINK = '.claude/skills/adf-plan-renumber';
const VISUALIZE_SKILL_LINK = '.claude/skills/adf-plan-visualize';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const STORED = '11111111-2222-4333-8444-555555555555';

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
  symlinkSync(join(adfRoot, 'skills/adf-plan-review'), join(project, REVIEW_SKILL_LINK));
  symlinkSync(join(adfRoot, 'skills/adf-plan-renumber'), join(project, RENUMBER_SKILL_LINK));
  symlinkSync(join(adfRoot, 'skills/adf-plan-visualize'), join(project, VISUALIZE_SKILL_LINK));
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
    plan: (id: string) => join(project, 'docs/drafts', id, 'plan.md'),
    sessionFile: (id: string) => join(project, 'docs/drafts', id, '.session'),
    claudeCall: () =>
      existsSync(log) ? (JSON.parse(readFileSync(log, 'utf8')) as { args: string[]; cwd: string }) : undefined,
    // Minden futás után ellenőrzi, hogy nem lett új branch, worktree vagy commit, és nincs commitra előkészített fájl.
    adf: (args: string[], options: { cwd?: string; env?: Record<string, string> } = {}) => {
      const before = gitState();
      const result = spawnSync(process.execPath, [adfBin, 'plan:start', ...args], {
        cwd: options.cwd ?? project,
        env: { ...env, ...options.env },
        encoding: 'utf8',
      });
      assert.equal(gitState(), before);
      return result;
    },
  };
}

test('névvel: a claude a projekt gyökeréből, a várt paraméterekkel indul, és a terv a vázlatmappába kerül', (t) => {
  const p = setup(t);
  const sub = p.inProject('apps/web');
  mkdirSync(sub, { recursive: true });

  const result = p.adf(['jegyzet-kereses'], { cwd: sub, env: { FAKE_WRITE: 'docs/drafts/jegyzet-kereses/plan.md' } });

  assert.equal(result.status, 0, result.stderr);
  const session = readFileSync(p.sessionFile('jegyzet-kereses'), 'utf8');
  assert.match(session, /\n$/);
  assert.match(session.trim(), UUID);
  assert.deepEqual(p.claudeCall(), {
    args: [
      '/adf-plan docs/drafts/jegyzet-kereses',
      '--session-id',
      session.trim(),
      '--remote-control',
      'próba projekt/drafts/jegyzet-kereses',
      '--add-dir',
      adfRoot,
    ],
    cwd: p.project,
  });
  assert.ok(existsSync(p.plan('jegyzet-kereses')));
  assert.match(result.stdout, /Új terv indul: docs\/drafts\/jegyzet-kereses\/plan\.md/);
  assert.match(result.stdout, /A terv itt van: docs\/drafts\/jegyzet-kereses\/plan\.md/);
  assert.match(result.stdout, /pnpm adf plan:start jegyzet-kereses/);
  assert.match(result.stdout, /pnpm adf plan:save/);
  assert.doesNotMatch(result.stdout, /folytatjuk/);
  assert.ok(!existsSync(p.inProject('docs/features')));
});

// K86 (a plan-save tervéből)
test('K86: a végén az utolsó sor a vázlat mentésének parancsa, „jóváhagyott” nélkül, és nincs commit', (t) => {
  const p = setup(t);
  // A p.adf azt is ellenőrzi, hogy nem lett új branch vagy commit, és nincs előkészített fájl.
  const result = p.adf(['001'], { env: { FAKE_WRITE: 'docs/drafts/001/plan.md' } });

  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.trimEnd().split('\n');
  assert.equal(lines.at(-1), 'A terv mentése új branchre: pnpm adf plan:save 001');
  assert.doesNotMatch(result.stdout, /jóváhagyott/);
});

test('név nélkül, vázlat nélkül: lista nélkül, terminál nélkül is rögtön a 001-es vázlat indul', (t) => {
  const p = setup(t);
  const result = p.adf([], { env: { FAKE_WRITE: 'docs/drafts/001/plan.md' } });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 5), [
    '/adf-plan docs/drafts/001',
    '--session-id',
    readFileSync(p.sessionFile('001'), 'utf8').trim(),
    '--remote-control',
    'próba projekt/drafts/001',
  ]);
  assert.match(result.stdout, /Új terv indul: docs\/drafts\/001\/plan\.md/);
  assert.match(result.stdout, /pnpm adf plan:start 001/);
  assert.doesNotMatch(result.stdout, /Folytatható vázlatok/);
});

test('a pontos kezdetű mappa (a K-nézetek helye) nem vázlat: egyedül nem hoz elő listát, és a sorszámot sem viszi', (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/drafts/.views'), { recursive: true });
  writeFileSync(p.inProject('docs/drafts/.views/001.html'), '<!DOCTYPE html>');
  const result = p.adf([], { env: { FAKE_WRITE: 'docs/drafts/001/plan.md' } });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/drafts/001');
  assert.doesNotMatch(result.stdout + result.stderr, /\.views/);
  assert.ok(existsSync(p.inProject('docs/drafts/.views/001.html')));
});

test('név nélkül, vázlatokkal, de terminál nélkül: hibával áll meg, nem vár, nem hoz létre semmit', (t) => {
  const p = setup(t);
  writePlan(p, '004', 'terv');
  writePlan(p, 'kereses', 'terv');

  const result = p.adf([]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /a bemenet nem terminál/);
  assert.match(result.stderr, /pnpm adf plan:start <vázlat>/);
  assert.match(result.stderr, /004/);
  assert.match(result.stderr, /kereses/);
  assert.equal(p.claudeCall(), undefined);
  assert.deepEqual(readdirSync(p.inProject('docs/drafts')).sort(), ['004', 'kereses']);
});

test('terminálon a lista a vázlatokat mutatja, és a választott vázlat folytatódik', async (t) => {
  const p = setup(t);
  writePlan(p, '001', '---\ntitle: Régebbi terv\nsize: M\n---\n', new Date('2026-01-01T10:00:00'));
  writePlan(p, '002', 'fejléc nélkül', new Date('2026-03-01T10:00:00'));

  const run = await inTerminal(t, p, {});
  assert.match(run.output(), /1\. 002  még nincs címe  \(2026-03-01 10:00\)[\s\S]*2\. 001  Régebbi terv  \(2026-01-01 10:00\)[\s\S]*3\. Új terv/);
  run.type('9\n');
  await run.waitFor(/Nincs ilyen lehetőség: „9”/);
  run.type('2\n');
  assert.equal(await run.exit(), 0);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 2), ['/adf-plan docs/drafts/001', '--session-id']);
  assert.deepEqual(p.claudeCall()?.args.slice(3, 5), ['--remote-control', 'próba projekt/drafts/001']);
  assert.match(run.output(), /Ezt a tervet folytatjuk: docs\/drafts\/001\/plan\.md/);
});

test('terminálon az „Új terv” a legnagyobb szám utáni vázlatot indítja', async (t) => {
  const p = setup(t);
  writePlan(p, '002', 'terv');
  writePlan(p, '010', 'terv');
  writePlan(p, '099-nevvel', 'terv');

  const run = await inTerminal(t, p, { FAKE_WRITE: 'docs/drafts/011/plan.md' });
  run.type('4\n');
  assert.equal(await run.exit(), 0);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/drafts/011');
  assert.ok(existsSync(p.plan('011')));
});

test('Ctrl+C a listánál: kilép, a claude nem indul, nem hoz létre semmit', async (t) => {
  const p = setup(t);
  writePlan(p, '001', 'terv');

  const run = await inTerminal(t, p, {});
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.match(run.output(), /Kiléptél, nem indult tervezés/);
  assert.equal(p.claudeCall(), undefined);
  assert.deepEqual(readdirSync(p.inProject('docs/drafts')), ['001']);
});

test('a plan.md megléte dönt, nem a claude kilépési kódja', (t) => {
  const p = setup(t);
  const withPlan = p.adf(['a'], { env: { FAKE_WRITE: 'docs/drafts/a/plan.md', FAKE_EXIT: '3' } });
  assert.equal(withPlan.status, 0);
  assert.match(withPlan.stdout, /A terv itt van/);

  const withoutPlan = p.adf(['b'], { env: { FAKE_EXIT: '3' } });
  assert.equal(withoutPlan.status, 0);
  assert.match(withoutPlan.stdout, /Nem készült terv/);
});

test('hibás névnél kiírja a szabályt, nem hoz létre semmit, és a claude nem indul el', (t) => {
  const p = setup(t);
  const bad = [['kérés'], ['Jegyzet'], ['jegyzet kereses'], ['../x'], [''], ['a', 'b'], ['-a'], ['a-'], ['a--b'], ['a\n']];
  for (const args of bad) {
    const result = p.adf(args);
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.match(result.stderr, /Például: pnpm adf plan:start jegyzet-kereses/);
  }
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(p.inProject('docs')));
});

test('a meglévő plan.md-t folytatja, és nem nyúl hozzá', (t) => {
  const p = setup(t);
  const original = Buffer.from('régi terv\r\nsorvége nélkül \u{1F4DD}');
  writePlan(p, 'regi', original);

  const result = p.adf(['regi']);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /folytatjuk[\s\S]*A terv itt van/);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/drafts/regi');
  assert.deepEqual(readFileSync(p.plan('regi')), original);
});

test('a folytatásról szóló üzenet már a beszélgetés előtt megjelenik', async (t) => {
  const p = setup(t);
  writePlan(p, 'regi', 'terv');
  const { output, interrupt } = await startAndWait(t, p, 'regi', { FAKE_WAIT: 'finish' });
  assert.match(output(), /Ezt a tervet folytatjuk: docs\/drafts\/regi\/plan\.md/);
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

  writePlan(p, 'regi', 'terv');
  assert.equal(p.adf(['regi'], { env: { PATH: bin } }).status, 1);
  assert.equal(readFileSync(p.plan('regi'), 'utf8'), 'terv');
  assert.ok(!existsSync(p.sessionFile('regi')), 'el sem indult beszélgetés azonosítója nem marad meg');

  // A korábbi azonosító megmarad, mert az új beszélgetés el sem indult.
  writeFileSync(p.sessionFile('regi'), STORED + '\n');
  assert.equal(p.adf(['regi'], { env: { PATH: bin } }).status, 1);
  assert.equal(readFileSync(p.sessionFile('regi'), 'utf8'), STORED + '\n');
});

test('terv nélküli kilépésnél csak az üres mappát távolítja el', (t) => {
  const p = setup(t);
  const numbered = p.adf([]);
  assert.equal(numbered.status, 0);
  assert.match(numbered.stdout, /Újrakezdeni így lehet: pnpm adf plan:start\n/);
  assert.ok(!existsSync(p.inProject('docs')), 'az adf által létrehozott szülőmappa sem marad ott');

  // Ami már előtte is megvolt, az a vázlat mappáján kívül üresen is megmarad.
  mkdirSync(p.inProject('docs/drafts'), { recursive: true });
  p.adf(['ures']);
  assert.ok(!existsSync(p.inProject('docs/drafts/ures')));
  assert.ok(existsSync(p.inProject('docs/drafts')));

  const result = p.adf([], { env: { FAKE_WRITE: 'docs/drafts/001/research.md' } });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Nem készült terv. Újrakezdeni így lehet: pnpm adf plan:start 001/);
  assert.ok(existsSync(p.inProject('docs/drafts/001/research.md')));
  assert.match(readFileSync(p.sessionFile('001'), 'utf8').trim(), UUID, 'ha a mappa megmarad, az azonosító is');
});

test('hiányzó vagy rossz helyre mutató skill-linknél hibát ad, és nem hoz létre semmit', (t) => {
  const p = setup(t);
  const check = (args: string[]) => {
    const result = p.adf(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Nem található a tervező skill: \.claude\/skills\/adf-plan\/SKILL\.md/);
    assert.equal(p.claudeCall(), undefined);
    assert.ok(!existsSync(p.inProject('docs')));
  };
  unlinkSync(p.inProject(SKILL_LINK));
  check(['uj']);
  check([]);
  symlinkSync('../../nincs-ilyen', p.inProject(SKILL_LINK));
  check(['uj']);
});

test('minden skill-link megvan: nincs figyelmeztetés', (t) => {
  const p = setup(t);
  const result = p.adf(['uj'], { env: { FAKE_WRITE: 'docs/drafts/uj/plan.md' } });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /átnéző skill/);
  assert.doesNotMatch(result.stderr, /számozó skill/);
  assert.doesNotMatch(result.stderr, /K-nézetet készítő skill/);
});

test('hiányzó vagy rossz helyre mutató átnéző skill-linknél figyelmeztet, de a tervezés elindul', (t) => {
  const p = setup(t);
  const check = (id: string) => {
    const result = p.adf([id], { env: { FAKE_WRITE: `docs/drafts/${id}/plan.md` } });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Figyelem: nem található az átnéző skill: \.claude\/skills\/adf-plan-review\/SKILL\.md/);
    assert.match(result.stderr, /A tervezés mehet nélküle/);
    assert.equal(p.claudeCall()?.args[0], `/adf-plan docs/drafts/${id}`);
    assert.ok(existsSync(p.plan(id)));
  };
  unlinkSync(p.inProject(REVIEW_SKILL_LINK));
  check('elso');
  symlinkSync('../../nincs-ilyen', p.inProject(REVIEW_SKILL_LINK));
  check('masodik');
});

test('hiányzó vagy rossz helyre mutató számozó skill-linknél figyelmeztet, de a tervezés elindul', (t) => {
  const p = setup(t);
  const check = (id: string) => {
    const result = p.adf([id], { env: { FAKE_WRITE: `docs/drafts/${id}/plan.md` } });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Figyelem: nem található a K-sorokat számozó skill: \.claude\/skills\/adf-plan-renumber\/SKILL\.md/);
    assert.match(result.stderr, /A tervezés mehet nélküle/);
    assert.doesNotMatch(result.stderr, /átnéző skill/);
    assert.equal(p.claudeCall()?.args[0], `/adf-plan docs/drafts/${id}`);
    assert.ok(existsSync(p.plan(id)));
  };
  unlinkSync(p.inProject(RENUMBER_SKILL_LINK));
  check('elso');
  symlinkSync('../../nincs-ilyen', p.inProject(RENUMBER_SKILL_LINK));
  check('masodik');
});

test('hiányzó vagy rossz helyre mutató nézetkészítő skill-linknél figyelmeztet, de a tervezés elindul', (t) => {
  const p = setup(t);
  const check = (id: string) => {
    const result = p.adf([id], { env: { FAKE_WRITE: `docs/drafts/${id}/plan.md` } });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Figyelem: nem található a K-nézetet készítő skill: \.claude\/skills\/adf-plan-visualize\/SKILL\.md/);
    assert.match(result.stderr, /A tervezés mehet nélküle/);
    assert.doesNotMatch(result.stderr, /átnéző skill|számozó skill/);
    assert.equal(p.claudeCall()?.args[0], `/adf-plan docs/drafts/${id}`);
    assert.ok(existsSync(p.plan(id)));
  };
  unlinkSync(p.inProject(VISUALIZE_SKILL_LINK));
  check('elso');
  symlinkSync('../../nincs-ilyen', p.inProject(VISUALIZE_SKILL_LINK));
  check('masodik');
});

test('git-repón kívül hibát ad, és nem hoz létre semmit', (t) => {
  const p = setup(t);
  const outside = join(p.base, 'kint');
  mkdirSync(outside);
  for (const args of [['uj'], []]) {
    const result = p.adf(args, { cwd: outside });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /nincs git-repóban/);
  }
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(join(outside, 'docs')));
});

test('Ctrl+C után az adf megvárja a claude-ot, és utána a szokásos módon fejezi be', async (t) => {
  const p = setup(t);
  // A claude elkapja a Ctrl+C-t, ír még egy tervet, és hibakóddal lép ki.
  const saved = await startAndWait(t, p, 'mentett', {
    FAKE_WAIT: 'finish',
    FAKE_WRITE: 'docs/drafts/mentett/plan.md',
    FAKE_EXIT: '130',
  });
  assert.deepEqual(await saved.interrupt(), [0, null]);
  assert.match(saved.output(), /A terv itt van/);

  // A claude-ot leállítja a Ctrl+C.
  rmSync(p.log);
  const killed = await startAndWait(t, p, 'megszakitott', { FAKE_WAIT: 'die' });
  assert.deepEqual(await killed.interrupt(), [0, null]);
  assert.match(killed.output(), /Nem készült terv/);
  assert.ok(!existsSync(p.inProject('docs/drafts/megszakitott')));
});

test('újraindításkor kapcsoló nélkül új beszélgetés indul, és a .session a legutóbbit tárolja', (t) => {
  const p = setup(t);
  writePlan(p, 'regi', 'terv');
  writeFileSync(p.sessionFile('regi'), STORED + '\n');

  const result = p.adf(['regi']);

  assert.equal(result.status, 0, result.stderr);
  const session = readFileSync(p.sessionFile('regi'), 'utf8').trim();
  assert.match(session, UUID);
  assert.notEqual(session, STORED);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 3), ['/adf-plan docs/drafts/regi', '--session-id', session]);
  assert.match(result.stdout, /Ugyanezt a beszélgetést így: pnpm adf plan:start regi --resume/);
});

test('--resume névvel: a tárolt beszélgetést folytatja, kezdő üzenet nélkül, és az azonosító nem változik', (t) => {
  const p = setup(t);
  writePlan(p, 'regi', 'terv');
  writeFileSync(p.sessionFile('regi'), STORED + '\n');

  for (const args of [['regi', '--resume'], ['--resume', 'regi']]) {
    const result = p.adf(args);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(p.claudeCall(), {
      args: ['--resume', STORED, '--remote-control', 'próba projekt/drafts/regi', '--add-dir', adfRoot],
      cwd: p.project,
    });
    assert.match(result.stdout, /Az előző beszélgetést folytatjuk: docs\/drafts\/regi\/plan\.md/);
    assert.match(result.stdout, /A terv itt van/);
    assert.equal(readFileSync(p.sessionFile('regi'), 'utf8'), STORED + '\n');
  }
});

test('--resume: hiányzó vázlatnál vagy azonosítónál hibával áll meg, és megmondja, hogyan indítható kapcsoló nélkül', (t) => {
  const p = setup(t);
  const missing = p.adf(['nincs', '--resume']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Nincs ilyen vázlat: docs\/drafts\/nincs/);
  assert.match(missing.stderr, /Kapcsoló nélkül új terv indul: pnpm adf plan:start/);
  assert.ok(!existsSync(p.inProject('docs')));

  writePlan(p, 'regi', 'terv');
  const check = () => {
    const result = p.adf(['regi', '--resume']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Ehhez a vázlathoz nincs folytatható beszélgetés: docs\/drafts\/regi/);
    assert.match(result.stderr, /pnpm adf plan:start regi\n?$/);
  };
  check();
  writeFileSync(p.sessionFile('regi'), 'nem uuid\n');
  check();
  assert.equal(p.claudeCall(), undefined);
  assert.equal(readFileSync(p.plan('regi'), 'utf8'), 'terv');
});

test('--resume név nélkül: új tervet nem kezd, terminál nélkül csak a folytatható vázlatokat sorolja fel', (t) => {
  const p = setup(t);
  const empty = p.adf(['--resume']);
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /Nincs folytatható beszélgetés. Kapcsoló nélkül indítsd: pnpm adf plan:start/);
  assert.ok(!existsSync(p.inProject('docs')));

  writePlan(p, '001', 'terv');
  assert.equal(p.adf(['--resume']).status, 1, 'azonosító nélküli vázlat nem számít');

  writePlan(p, '002', 'terv');
  writeFileSync(p.sessionFile('002'), STORED + '\n');
  const result = p.adf(['--resume']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pnpm adf plan:start <vázlat> --resume/);
  assert.match(result.stderr, /A vázlatok: 002$/m);
  assert.equal(p.claudeCall(), undefined);
  assert.deepEqual(readdirSync(p.inProject('docs/drafts')).sort(), ['001', '002']);
});

test('--resume terminálon: a listában csak a folytatható vázlatok vannak, „Új terv” nincs', async (t) => {
  const p = setup(t);
  writePlan(p, '001', 'terv', new Date('2026-01-01T10:00:00'));
  writePlan(p, '002', 'terv', new Date('2026-03-01T10:00:00'));
  writeFileSync(p.sessionFile('001'), STORED + '\n');

  const run = await inTerminal(t, p, {}, '--resume');
  assert.match(run.output(), /Folytatható beszélgetések:\s+1\. 001  még nincs címe  \(2026-01-01 10:00\)\r?\n\S*\s*\S*Írd be/);
  assert.doesNotMatch(run.output(), /Új terv|002|--resume\)/);
  run.type('2\n');
  await run.waitFor(/Nincs ilyen lehetőség: „2”/);
  run.type('1\n');
  assert.equal(await run.exit(), 0);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 4), ['--resume', STORED, '--remote-control', 'próba projekt/drafts/001']);
  assert.match(run.output(), /Az előző beszélgetést folytatjuk: docs\/drafts\/001\/plan\.md/);
});

test('a lista jelzi, melyik vázlatnál folytatható a beszélgetés', async (t) => {
  const p = setup(t);
  writePlan(p, '001', 'terv', new Date('2026-01-01T10:00:00'));
  writePlan(p, '002', 'terv', new Date('2026-03-01T10:00:00'));
  writeFileSync(p.sessionFile('001'), STORED + '\n');

  const run = await inTerminal(t, p, {});
  assert.match(run.output(), /1\. 002  még nincs címe  \(2026-03-01 10:00\)\r?\n/);
  assert.match(run.output(), /2\. 001  még nincs címe  \(2026-01-01 10:00\)  · a beszélgetés is folytatható \(--resume\)/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

test('terv nélkül a csak azonosítót tartalmazó vázlatmappa sem marad meg, --resume után sem', (t) => {
  const p = setup(t);
  assert.equal(p.adf(['ures']).status, 0);
  assert.ok(!existsSync(p.inProject('docs')));

  mkdirSync(p.inProject('docs/drafts/regi'), { recursive: true });
  writeFileSync(p.sessionFile('regi'), STORED + '\n');
  const result = p.adf(['regi', '--resume']);
  assert.equal(result.status, 0);
  assert.equal(p.claudeCall()?.args[1], STORED);
  assert.match(result.stdout, /Nem készült terv/);
  assert.ok(!existsSync(p.inProject('docs/drafts/regi')));
});

function writePlan(p: ReturnType<typeof setup>, id: string, content: string | Buffer, modified?: Date) {
  mkdirSync(p.inProject('docs/drafts', id), { recursive: true });
  writeFileSync(p.plan(id), content);
  if (modified) utimesSync(p.plan(id), modified, modified);
}

// Név nélkül indítja a plan:start-ot az ál-terminálban, és megvárja, amíg a lista a kérdéssel együtt megjelenik.
function inTerminal(t: TestContext, p: ReturnType<typeof setup>, env: Record<string, string>, extra = '') {
  return terminal(t, {
    args: ['plan:start', ...(extra ? [extra] : [])],
    cwd: p.project,
    env: { ...p.env, ...env },
    first: /Írd be a számát/,
  });
}

// Saját folyamatcsoportban indítja az adf-et, és megvárja, amíg az ál-claude fut. A Ctrl+C
// a terminálban az egész csoportnak szól, ezért az interrupt() is mindkettőnek küldi.
async function startAndWait(t: TestContext, p: ReturnType<typeof setup>, name: string, env: Record<string, string>) {
  const child = spawn(process.execPath, [adfBin, 'plan:start', name], {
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

// Mentett terv, ahogy a plan:save hagyja: a saját branchén, a végleges helyén, commitolva, .session nélkül.
function savePlan(p: ReturnType<typeof setup>, type: 'feature' | 'fix', name: string, title = 'Mentett terv') {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: p.project, encoding: 'utf8' });
  const dir = `docs/${type === 'feature' ? 'features' : 'fixes'}/${name}`;
  git('switch', '-q', '-c', `${type}/${name}`);
  mkdirSync(p.inProject(dir), { recursive: true });
  writeFileSync(p.inProject(dir, 'plan.md'), `---\ntitle: ${title}\ntype: ${type}\nname: ${name}\n---\n`);
  git('add', dir);
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', `${name}: terv`);
  return { dir, git, stored: p.inProject('.git/adf/sessions', `${type}-${name}`) };
}

test('mentett terv névvel: a branch terve folytatódik, a vázlat előtt, az azonosító a git közös könyvtárába kerül', (t) => {
  const p = setup(t);
  const { dir, git, stored } = savePlan(p, 'feature', 'kereses');
  writePlan(p, 'kereses', 'azonos nevű vázlat');

  const result = p.adf(['kereses']);

  assert.equal(result.status, 0, result.stderr);
  const session = readFileSync(stored, 'utf8');
  assert.match(session.trim(), UUID);
  assert.deepEqual(p.claudeCall(), {
    args: [`/adf-plan ${dir}`, '--session-id', session.trim(), '--remote-control', 'próba projekt/feature/kereses', '--add-dir', adfRoot],
    cwd: p.project,
  });
  assert.match(result.stdout, /Ezt a mentett tervet folytatjuk: docs\/features\/kereses\/plan\.md \(feature\/kereses\)/);
  assert.match(result.stdout, /A terv itt van: docs\/features\/kereses\/plan\.md \(feature\/kereses\)/);
  assert.match(result.stdout, /pnpm adf plan:start kereses --resume/);
  assert.doesNotMatch(result.stdout, /nincs commitolva|plan:save/);
  assert.ok(!existsSync(p.inProject(dir, '.session')));
  assert.equal(git('status', '--porcelain', '--untracked-files=all', '--', dir), '', 'a mentett terv mappájában nem keletkezik fájl');
  assert.equal(readFileSync(p.plan('kereses'), 'utf8'), 'azonos nevű vázlat');
});

test('mentett terv: ha változott, a plan:save-et ajánlja, és nem commitol', (t) => {
  const p = setup(t);
  const { dir, git } = savePlan(p, 'fix', 'hibas-datum');
  const head = git('rev-parse', 'HEAD');

  const result = p.adf(['hibas-datum'], { env: { FAKE_WRITE: `${dir}/plan.md` } });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 1), [`/adf-plan docs/fixes/hibas-datum`]);
  assert.deepEqual(p.claudeCall()?.args.slice(3, 5), ['--remote-control', 'próba projekt/fix/hibas-datum']);
  assert.ok(existsSync(p.inProject('.git/adf/sessions/fix-hibas-datum')));
  assert.match(result.stdout, /A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save\n?$/);
  assert.doesNotMatch(result.stdout, /git (add|commit|switch)/);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.match(git('status', '--porcelain'), /^ M docs\/fixes\/hibas-datum\/plan\.md/);
});

// A mentett terv mellé commitolt napló.
function commitLog(p: ReturnType<typeof setup>, { dir, git }: ReturnType<typeof savePlan>) {
  const file = `${dir}/approvals.jsonl`;
  writeFileSync(p.inProject(file), 'régi napló\n');
  git('add', file);
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'napló');
  return file;
}

test('plan-approve/K59: a plan.md változott: a plan:save-et ajánlja, és nem commitol; változott napló és más fájl mellett is', async (t) => {
  const cases = [
    { name: 'alapeset, a napló nem változott', written: 'plan.md', logChanged: false },
    { name: 'a napló is változott', written: 'plan.md', logChanged: true },
    { name: 'a plan.md helyett más fájl és a napló', written: 'research.md', logChanged: true },
  ];
  for (const { name, written, logChanged } of cases) {
    await t.test(name, (t) => {
      const p = setup(t);
      const saved = savePlan(p, 'feature', 'kereses');
      const file = commitLog(p, saved);
      if (logChanged) writeFileSync(p.inProject(file), 'más napló\n');
      const head = saved.git('rev-parse', 'HEAD');
      const result = p.adf(['kereses'], { env: { FAKE_WRITE: `${saved.dir}/${written}` } });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save\n?$/);
      assert.equal(saved.git('rev-parse', 'HEAD'), head);
      assert.notEqual(saved.git('status', '--porcelain', '--', `${saved.dir}/${written}`), '');
    });
  }
});

test('plan-approve/K60: csak a napló változott: a plan:save-et nem ajánlja', async (t) => {
  const cases: { name: string; before: (p: ReturnType<typeof setup>, saved: ReturnType<typeof savePlan>) => void }[] = [
    { name: 'új napló', before: () => {} },
    { name: 'a commitolt napló módosult', before: commitLog },
    {
      name: 'előkészített napló',
      before: (p, { dir, git }) => {
        writeFileSync(p.inProject(dir, 'approvals.jsonl'), 'régi napló\n');
        git('add', `${dir}/approvals.jsonl`);
      },
    },
  ];
  for (const { name, before } of cases) {
    await t.test(name, (t) => {
      const p = setup(t);
      const saved = savePlan(p, 'feature', 'kereses');
      before(p, saved);
      const file = `${saved.dir}/approvals.jsonl`;
      const result = p.adf(['kereses'], { env: { FAKE_WRITE: file } });
      assert.equal(result.status, 0, result.stderr);
      assert.notEqual(saved.git('status', '--porcelain', '--', file), '', 'a napló tényleg változott');
      assert.match(result.stdout, /A terv itt van: docs\/features\/kereses\/plan\.md \(feature\/kereses\)/);
      assert.doesNotMatch(result.stdout + result.stderr, /nincs commitolva|plan:save/);
    });
  }
});

test('mentett terv: ha a claude közben másik branchre vált, a váltás parancsát is kiírja', (t) => {
  const p = setup(t);
  const { dir, git } = savePlan(p, 'feature', 'kereses');
  // Az ál-claude helyett itt egy kis szkript módosítja a tervet, és vált branchet.
  writeFileSync(
    join(p.base, 'bin/claude'),
    `#!/bin/sh\necho más > ${dir}/plan.md\ngit switch -q -c masik\n`,
  );
  const result = spawnSync(process.execPath, [adfBin, 'plan:start', 'kereses'], { cwd: p.project, env: p.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /A commitja a feature\/kereses branchen: git switch feature\/kereses, utána pnpm adf plan:save/);
  assert.equal(git('symbolic-ref', '--short', 'HEAD').trim(), 'masik');
  assert.ok(existsSync(p.inProject(dir, 'plan.md')), 'a mentett terv mappáját nem törli');
});

test('mentett terv --resume: a tárolt beszélgetést folytatja; azonosító nélkül a kapcsoló nélküli parancsot írja ki', (t) => {
  const p = setup(t);
  const { stored } = savePlan(p, 'feature', 'kereses');

  const missing = p.adf(['kereses', '--resume']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Ehhez a mentett tervhez nincs folytatható beszélgetés: docs\/features\/kereses/);
  assert.match(missing.stderr, /pnpm adf plan:start kereses\n?$/);
  assert.equal(p.claudeCall(), undefined);

  mkdirSync(join(stored, '..'), { recursive: true });
  writeFileSync(stored, STORED + '\n');
  const result = p.adf(['--resume', 'kereses']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.claudeCall()?.args, ['--resume', STORED, '--remote-control', 'próba projekt/feature/kereses', '--add-dir', adfRoot]);
  assert.match(result.stdout, /Az előző beszélgetést folytatjuk: docs\/features\/kereses\/plan\.md/);
  assert.equal(readFileSync(stored, 'utf8'), STORED + '\n');
});

test('mentett terv: az azonosító a worktree-ből is látszik, mert a git közös könyvtárában van', (t) => {
  const p = setup(t);
  const { git, stored } = savePlan(p, 'feature', 'kereses');
  git('switch', '-q', 'master');
  const wt = join(p.base, 'munkamappa');
  git('worktree', 'add', '-q', wt, 'feature/kereses');
  mkdirSync(join(wt, '.claude/skills'), { recursive: true });
  symlinkSync(join(adfRoot, 'skills/adf-plan'), join(wt, SKILL_LINK));
  mkdirSync(join(stored, '..'), { recursive: true });
  writeFileSync(stored, STORED + '\n');

  const result = p.adf(['kereses', '--resume'], { cwd: wt });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.claudeCall(), {
    args: ['--resume', STORED, '--remote-control', 'munkamappa/feature/kereses', '--add-dir', adfRoot],
    cwd: wt,
  });
});

test('más branch mentett tervének neve: hibával áll meg, kiírja a váltás parancsát, és nem vált branchet', (t) => {
  const p = setup(t);
  const { git } = savePlan(p, 'feature', 'kereses');
  git('switch', '-q', 'master');

  const result = p.adf(['kereses']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Nincs ilyen vázlat: docs\/drafts\/kereses, de van ilyen branch: feature\/kereses/);
  assert.match(result.stderr, /git switch feature\/kereses\n\s+pnpm adf plan:start kereses/);
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(p.inProject('docs')));
  assert.equal(p.adf(['kereses', '--resume']).status, 1);

  // Ha van ilyen nevű vázlat, az folytatódik.
  writePlan(p, 'kereses', 'vázlat');
  assert.equal(p.adf(['kereses']).status, 0);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/drafts/kereses');
});

test('feature branchen terv nélkül nincs mentett terv: a régi viselkedés marad', (t) => {
  const p = setup(t);
  execFileSync('git', ['switch', '-q', '-c', 'feature/ures'], { cwd: p.project });
  const result = p.adf(['ures']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/drafts/ures');
  assert.ok(!existsSync(p.inProject('.git/adf')));
});

test('név nélkül, terminál nélkül, mentett tervvel: hibával áll meg, és a mentett tervet is felsorolja', (t) => {
  const p = setup(t);
  savePlan(p, 'feature', 'kereses');
  const result = p.adf([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /A mentett terv: kereses \(feature\/kereses\)/);
  assert.doesNotMatch(result.stderr, /A vázlatok/);
  assert.equal(p.claudeCall(), undefined);
  assert.ok(!existsSync(p.inProject('docs/drafts')));
});

test('terminálon a mentett terv az első sor, más branch terve nem látszik, és választható', async (t) => {
  const p = setup(t);
  savePlan(p, 'feature', 'masik', 'Más branch terve');
  execFileSync('git', ['switch', '-q', 'master'], { cwd: p.project });
  savePlan(p, 'feature', 'kereses', 'Jegyzetkeresés');
  writePlan(p, '001', 'terv', new Date('2026-01-01T10:00:00'));

  const run = await inTerminal(t, p, {});
  assert.match(
    run.output(),
    /Folytatható tervek:\s+1\. mentett terv: Jegyzetkeresés \(feature\/kereses\)\r?\n\s+2\. 001  még nincs címe  \(2026-01-01 10:00\)\r?\n\s+3\. Új terv/,
  );
  assert.doesNotMatch(run.output(), /Más branch terve|masik/);
  run.type('1\n');
  assert.equal(await run.exit(), 0);
  assert.equal(p.claudeCall()?.args[0], '/adf-plan docs/features/kereses');
  assert.match(run.output(), /Ezt a mentett tervet folytatjuk/);
});

test('--resume terminálon: a mentett terv csak tárolt azonosítóval jelenik meg', async (t) => {
  const p = setup(t);
  const { stored } = savePlan(p, 'feature', 'kereses', 'Jegyzetkeresés');
  writePlan(p, '001', 'terv');
  writeFileSync(p.sessionFile('001'), STORED + '\n');

  const without = await inTerminal(t, p, {}, '--resume');
  assert.doesNotMatch(without.output(), /mentett terv/);
  without.type('\x03');
  assert.equal(await without.exit(), 130);

  mkdirSync(join(stored, '..'), { recursive: true });
  writeFileSync(stored, '22222222-2222-4333-8444-555555555555\n');
  const run = await inTerminal(t, p, {}, '--resume');
  assert.match(run.output(), /1\. mentett terv: Jegyzetkeresés \(feature\/kereses\)\r?\n\s+2\. 001/);
  run.type('1\n');
  assert.equal(await run.exit(), 0);
  assert.deepEqual(p.claudeCall()?.args.slice(0, 2), ['--resume', '22222222-2222-4333-8444-555555555555']);
});

test('mentett terv, hiányzó claude: a mappa megmarad, az azonosító nem', (t) => {
  const p = setup(t);
  const { dir, stored } = savePlan(p, 'feature', 'kereses');
  const bin = join(p.base, 'csak-git');
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, 'node'));
  symlinkSync(execFileSync('which', ['git'], { encoding: 'utf8' }).trim(), join(bin, 'git'));

  const result = p.adf(['kereses'], { env: { PATH: bin } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Nem található a claude parancs/);
  assert.ok(existsSync(p.inProject(dir, 'plan.md')));
  assert.ok(!existsSync(stored));
});
