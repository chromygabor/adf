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
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { inTerminal } from './terminal.ts';

const adfRoot = join(import.meta.dirname, '..');
const adfBin = join(adfRoot, 'bin/adf.ts');
const TEMPLATE = join(adfRoot, 'skills/adf-plan/plan-template.hu.md');

// Helyes, teljes vázlatfejléc; a tesztek ebből írnak el egy-egy sort.
const PLAN = '---\ntitle: Keresés a jegyzetekben\ntype: feature\nname: kereses\nsize: M\n---\n\n## Cél és rögzített döntések\n\nSzöveg.\n';

// Az ál-claude: naplózza az argumentumait és a standard bemenetét (soronként egy JSON), és a FAKE_ANSWERS
// fájl soron következő válaszát írja ki (ha elfogytak, az utolsót). Válasz nélkül hibát jelez.
const FAKE_CLAUDE = `#!${process.execPath}
const { appendFileSync, existsSync, readFileSync } = require('node:fs');
const { FAKE_LOG, FAKE_ANSWERS } = process.env;
let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (stdin += chunk));
process.stdin.on('end', () => {
  const calls = existsSync(FAKE_LOG) ? readFileSync(FAKE_LOG, 'utf8').split('\\n').filter(Boolean).length : 0;
  appendFileSync(FAKE_LOG, JSON.stringify({ args: process.argv.slice(2), stdin }) + '\\n');
  const answers = existsSync(FAKE_ANSWERS) ? JSON.parse(readFileSync(FAKE_ANSWERS, 'utf8')) : [];
  const answer = answers[Math.min(calls, answers.length - 1)] ?? { type: 'result', is_error: true, result: 'nincs megadott válasz' };
  process.stdout.write(JSON.stringify(answer));
  process.exit(answer.is_error ? 1 : 0);
});
`;

// Ideiglenes git-repó master branchcsel és egy kezdő committal; a fejlesztő repójához nem nyúl.
function setup(t: TestContext) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'adf-plan-save-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const project = join(base, 'próba projekt');
  mkdirSync(project);
  // Valódi claude soha nem indulhat: az ál-claude mindig elöl van a PATH-ban.
  const bin = join(base, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'claude'), FAKE_CLAUDE);
  chmodSync(join(bin, 'claude'), 0o755);
  const log = join(base, 'claude.log');
  const answersFile = join(base, 'answers.json');
  // A git ne lásson se a fejlesztő repójára mutató változót (például egy hookból), se a gépi beállításokat
  // (globális hookok, aláírás): minden git-hívás csak az ideiglenes repót érheti el.
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const env = {
    ...cleanEnv,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    PATH: `${bin}:${process.env.PATH}`,
    FAKE_LOG: log,
    FAKE_ANSWERS: answersFile,
  };

  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, env, encoding: 'utf8' });
  // Hibánál üres szöveget ad, így a detached HEAD is leírható.
  const gitOrEmpty = (...args: string[]) => spawnSync('git', args, { cwd: project, env, encoding: 'utf8' }).stdout;
  git('init', '-q', '-b', 'master');
  // A plan:save commitjához; csak az ideiglenes repó beállítása.
  git('config', 'user.name', 't');
  git('config', 'user.email', 't@example.invalid');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'kezdet');

  // A repó teljes állapota: refek, HEAD, index, munkafa (a fájlok tartalmával együtt).
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.name === '.git') return [];
      if (entry.isDirectory()) return [`${relative(project, path)}/`, ...files(path)];
      return [`${relative(project, path)}: ${readFileSync(path, 'utf8')}`];
    });
  const state = () =>
    [
      git('for-each-ref'),
      gitOrEmpty('symbolic-ref', '-q', 'HEAD'),
      git('rev-parse', 'HEAD'),
      git('diff', '--cached'),
      git('status', '--porcelain', '--untracked-files=all'),
      ...files(project),
    ].join('\n');

  return {
    base,
    project,
    env,
    git,
    state,
    inProject: (...parts: string[]) => join(project, ...parts),
    writePlan: (id: string, content: string, modified?: Date) => {
      const plan = join(project, 'docs/drafts', id, 'plan.md');
      mkdirSync(join(project, 'docs/drafts', id), { recursive: true });
      writeFileSync(plan, content);
      if (modified) utimesSync(plan, modified, modified);
    },
    // Az ál-claude válaszai, sorban.
    answers: (list: unknown[]) => writeFileSync(answersFile, JSON.stringify(list)),
    // Az ál-claude hívásai, sorban; ha nem indult, üres.
    claudeCalls: (): { args: string[]; stdin: string }[] =>
      existsSync(log)
        ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
        : [],
    // Az ál-terminálban futtatja a plan:save-et, és megvárja a first szöveget.
    inTerminal: (t: TestContext, args: string[], first: RegExp, extraEnv: Record<string, string> = {}, cwd = project) =>
      inTerminal(t, { args: ['plan:save', ...args], cwd, env: { ...env, ...extraEnv }, first }),
    // Terminál nélkül (a bemenet cső) futtatja a plan:save-et.
    adf: (args: string[], cwd = project) =>
      spawnSync(process.execPath, [adfBin, 'plan:save', ...args], { cwd, env, encoding: 'utf8' }),
  };
}

type Project = ReturnType<typeof setup>;

// Lefuttatja, és ellenőrzi, hogy 1-es kóddal állt meg, és semmi nem változott (branch, HEAD, index, fájlok).
function failsWithoutChange(p: Project, args: string[], cwd?: string) {
  const before = p.state();
  const result = p.adf(args, cwd);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(p.state(), before);
  return result;
}

const missingHeader = (id: string) =>
  `A tervnek nincs fejléce vagy title sora: docs/drafts/${id}/plan.md. A fejléc mintája: ${TEMPLATE}`;

// --- A parancs megadása ---

// K1
test('K1: két argumentummal hibával áll meg, és nem változik semmi', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.writePlan('002', PLAN.replace('kereses', 'masik'));
  const result = failsWithoutChange(p, ['001', '002']);
  assert.match(result.stderr, /Legfeljebb egy vázlatot lehet megadni\.\s+Például: pnpm adf plan:save 001/);
});

// K2
test('K2: se vázlat, se mentett terv: hibával áll meg, és felsorolja a vázlatokat', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.writePlan('kereses', PLAN);
  const result = failsWithoutChange(p, ['nincs-ilyen']);
  assert.match(result.stderr, /Nincs ilyen vázlat vagy mentett terv: nincs-ilyen\n/);
  assert.match(result.stderr, /A vázlatok: (001, kereses|kereses, 001)/);
});

// K3
test('K3: a névszabályt sértő argumentum hiba, és nem keres ilyen mappát', (t) => {
  const p = setup(t);
  // Ha az argumentumot útvonalnak venné, ezt a helyes tervet találná meg.
  mkdirSync(p.inProject('docs/features/x'), { recursive: true });
  writeFileSync(p.inProject('docs/features/x/plan.md'), PLAN.replace('kereses', 'x'));
  const result = failsWithoutChange(p, ['../features/x']);
  assert.match(
    result.stderr,
    /A vázlat vagy a név csak ékezet nélküli kisbetűből, számból és kötőjelből állhat, most: \.\.\/features\/x/,
  );
  assert.doesNotMatch(result.stderr, /fejléc|foglalt|terminál/);
});

// K4
test('K4: git-repón kívül hibával áll meg', (t) => {
  const p = setup(t);
  const outside = join(p.base, 'kint');
  mkdirSync(outside);
  const result = p.adf(['001'], outside);
  assert.equal(result.status, 1);
  assert.match(result.stderr, new RegExp(`Ez a mappa nincs git-repóban: ${outside.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.deepEqual(readdirSync(outside), []);
});

// --- Ellenőrzés mentés előtt ---

// K10
test('K10: a vázlatban nincs plan.md: hibával áll meg, nem jön létre branch', (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/drafts/001'), { recursive: true });
  writeFileSync(p.inProject('docs/drafts/001/research.md'), 'kutatás\n');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /Ebben a vázlatban nincs terv: docs\/drafts\/001\/plan\.md/);
});

// K11
test('K11: a plan.md első sora nem ---: a fejléc mintájára mutat, a plan.md nem változik', (t) => {
  const p = setup(t);
  p.writePlan('001', '# Terv\n\ntitle: Keresés\n');
  const result = failsWithoutChange(p, ['001']);
  assert.ok(result.stderr.includes(missingHeader('001')), result.stderr);
});

// K12
test('K12: nincs záró --- sor: ugyanaz az üzenet, a plan.md nem változik', (t) => {
  const p = setup(t);
  p.writePlan('001', '---\ntitle: Keresés\ntype: feature\nname: kereses\nsize: M\n\n## Cél\n');
  const result = failsWithoutChange(p, ['001']);
  assert.ok(result.stderr.includes(missingHeader('001')), result.stderr);
});

// K13
test('K13: a fejlécben nincs title sor: ugyanaz az üzenet, a plan.md nem változik', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('title: Keresés a jegyzetekben\n', ''));
  const result = failsWithoutChange(p, ['001']);
  assert.ok(result.stderr.includes(missingHeader('001')), result.stderr);
});

// K14
test('K14: ismeretlen fejlécmező: megnevezi, és nem változik semmi', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', 'size: M\nstatus: kész\n'));
  const result = failsWithoutChange(p, ['001']);
  assert.match(
    result.stderr,
    /A vázlat fejlécében csak title, type, name és size lehet, ezek nem: status\. Javítsd kézzel, és futtasd újra\./,
  );
});

// K15
test('K15: a vázlat fejlécében base sor van: hiba, nem változik semmi', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', 'size: M\nbase: master\n'));
  const result = failsWithoutChange(p, ['001']);
  assert.match(
    result.stderr,
    /A vázlat fejlécében csak title, type, name és size lehet, ezek nem: base\. Javítsd kézzel, és futtasd újra\./,
  );
});

// K18
test('K18: a type nem feature és nem fix: megnevezi az értéket', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature', 'type: feladat'));
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A type értéke feature vagy fix lehet, most: feladat/);
});

// K19
test('K19: a name sérti a névszabályt: megnevezi az értéket', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('name: kereses', 'name: Keresés_1'));
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A name csak ékezet nélküli kisbetűből, számból és kötőjelből állhat, most: Keresés_1/);
});

// K20
test('K20: a size nem S, M vagy L: megnevezi az értéket', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M', 'size: XL'));
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A size értéke S, M vagy L lehet, most: XL/);
});

// K22
test('K22: már van feature/<név> branch: a név foglalt, a vázlat nem mozdul', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.git('branch', 'feature/kereses');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A név foglalt, ez foglalja: feature\/kereses branch/);
});

// K23
test('K23: van type és name, nincs size, és foglalt a feature/<név>: a foglaltság hibája jön', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', ''));
  p.git('branch', 'feature/kereses');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A név foglalt, ez foglalja: feature\/kereses branch/);
});

// K24
test('K24: csak title és name van, és foglalt a fix/<név>: a foglaltság hibája jön', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature\n', '').replace('size: M\n', ''));
  p.git('branch', 'fix/kereses');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A név foglalt, ez foglalja: fix\/kereses branch/);
});

// K25
test('K25: a type feature, de már van fix/<név> branch: a név foglalt', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.git('branch', 'fix/kereses');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A név foglalt, ez foglalja: fix\/kereses branch/);
});

// K26
test('K26: létezik a docs/features/<név>/ mappa: a név foglalt, a mappa tartalma nem változik', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  mkdirSync(p.inProject('docs/features/kereses'), { recursive: true });
  writeFileSync(p.inProject('docs/features/kereses/plan.md'), 'régi terv\n');
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A név foglalt, ez foglalja: docs\/features\/kereses\//);
});

// K27
test('K27: detached HEAD: hibával áll meg, nem jön létre branch', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.git('switch', '-q', '--detach');
  const result = failsWithoutChange(p, ['001']);
  assert.match(
    result.stderr,
    /Nem állsz branchen, ezért nem tudom, honnan induljon az új branch\. Válts egy branchre, és próbáld újra\./,
  );
});

// K28
test('K28: minden rendben, de a bemenet nem terminál: hibával áll meg, nem jön létre branch', (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const result = failsWithoutChange(p, ['001']);
  assert.match(result.stderr, /A plan:save mentés előtt rákérdez, ehhez terminál kell\. Futtasd terminálból\./);
});

// --- A vázlat kiválasztása ---

const LIST_PROMPT = /Írd be a számát/;
const QUESTION = /Jó így, mentsem\? \(i\/n\)/;
const QUESTION_TEXT = 'Jó így, mentsem? (i/n)';
const count = (text: string, part: string) => text.split(part).length - 1;

// K5
test('K5: argumentum nélkül a „Menthető vázlatok:” lista jön, legfrissebb elöl, „Új terv” nélkül, és a választott vázlattal folytatja', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('Keresés a jegyzetekben', 'Régebbi terv'), new Date('2026-01-01T10:00:00'));
  p.writePlan('002', PLAN.replace('kereses', 'masik').replace('Keresés a jegyzetekben', 'Újabb terv'), new Date('2026-03-01T10:00:00'));

  const run = await p.inTerminal(t, [], LIST_PROMPT);
  assert.match(
    run.output(),
    /Menthető vázlatok:\r?\n\s+1\. 002  Újabb terv  \(2026-03-01 10:00\)\r?\n\s+2\. 001  Régebbi terv  \(2026-01-01 10:00\)\r?\n\S*\s*\S*Írd be/,
  );
  assert.doesNotMatch(run.output(), /Új terv|Folytatható/);
  // A 3. sor az „Új terv” helye volna: itt nincs ilyen lehetőség.
  run.type('3\n');
  await run.waitFor(/Nincs ilyen lehetőség: „3”/);
  run.type('2\n');
  await run.waitFor(QUESTION);
  assert.match(run.output(), /Mentés: docs\/drafts\/001\/plan\.md → docs\/features\/kereses\/plan\.md, új branch: feature\/kereses/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K6
test('K6: argumentum nélkül, vázlat nélkül: hibával áll meg, és a tervezés parancsát mutatja', (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/drafts'), { recursive: true });
  const result = failsWithoutChange(p, []);
  assert.match(result.stderr, /Nincs menthető vázlat\. Tervezni így lehet: pnpm adf plan:start/);
});

// K7
test('K7: argumentum nélkül, a bemenet nem terminál: hibával áll meg, felsorolja a vázlatokat, és nem vár', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.writePlan('masik', PLAN.replace('kereses', 'masik'));
  const before = p.state();
  // A bemenet nyitott cső marad: ha várna rá, nem lépne ki magától.
  const child = spawn(process.execPath, [adfBin, 'plan:save'], { cwd: p.project, stdio: ['pipe', 'pipe', 'pipe'] });
  t.after(() => child.kill('SIGKILL'));
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const closed = once(child, 'close');
  const code = await Promise.race([closed.then(([c]) => c as number), sleep(5000).then(() => 'vár')]);
  child.stdin.end();
  assert.equal(code, 1, stderr);
  assert.equal(p.state(), before);
  assert.match(
    stderr,
    /A választólistához terminál kell, de a bemenet nem terminál\.\s+Add meg a vázlatot: pnpm adf plan:save <vázlat>/,
  );
  assert.match(stderr, /A vázlatok: (001, masik|masik, 001)/);
});

// K8
test('K8: Ctrl+C a listánál: „Kiléptél, nem mentettem.”, 130-as kód, nem változik semmi', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const before = p.state();
  const run = await p.inTerminal(t, [], LIST_PROMPT);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.match(run.output(), /Kiléptél, nem mentettem\./);
  assert.equal(p.state(), before);
});

// --- Ellenőrzés mentés előtt: alapeset ---

// K9
test('K9: nyitott kérdések mellett sem áll meg: jön az összefoglaló és a kérdés', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN + '\n## Nyitott kérdések\n\n- Melyik adatbázis legyen?\n- Kell-e lapozás?\n');
  const run = await p.inTerminal(t, ['001'], QUESTION);
  assert.match(run.output(), /Ezen a branchen állsz: master\./);
  assert.doesNotMatch(run.output(), /kérdés/i);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// --- Összefoglaló és kérdés ---

const summary = (branch: string, id: string, type: 'feature' | 'fix', name: string) =>
  [
    `Ezen a branchen állsz: ${branch}. Az új branch innen ágazik le, és ide olvad majd vissza.`,
    `Mentés: docs/drafts/${id}/plan.md → docs/${type === 'feature' ? 'features' : 'fixes'}/${name}/plan.md, új branch: ${type}/${name}`,
  ].join('\n');
const question = (branch: string) => `Az új branch a(z) ${branch} branchről ágazik le. ${QUESTION_TEXT}`;
// Az ál-terminál \r\n sorvéget ad, a readline pedig kurzorvezérlő kódokat ír a kérdés elé.
const plain = (text: string) => text.replace(/\r\n/g, '\n').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');

// K29
test('K29: a master branchen, tiszta munkafával: összefoglaló és kérdés, figyelmeztetés nélkül', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const run = await p.inTerminal(t, ['001'], QUESTION);
  const output = plain(run.output());
  assert.ok(output.includes(`${summary('master', '001', 'feature', 'kereses')}\n${question('master')}`), output);
  assert.doesNotMatch(output, /Figyelem/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K30
test('K30: másik branchen állva az első sor és a kérdés azt a branchet nevezi meg, figyelmeztetés nélkül', async (t) => {
  const p = setup(t);
  p.git('switch', '-q', '-c', 'adf-development');
  p.writePlan('001', PLAN.replace('type: feature', 'type: fix'));
  const run = await p.inTerminal(t, ['001'], QUESTION);
  const output = plain(run.output());
  assert.ok(output.includes(`${summary('adf-development', '001', 'fix', 'kereses')}\n${question('adf-development')}`), output);
  assert.doesNotMatch(output, /Figyelem|master/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K31
test('K31: nem commitolt fájloknál a kérdés előtt figyelmeztet, és egyenként felsorolja őket, a vázlat mappája nélkül', async (t) => {
  const p = setup(t);
  writeFileSync(p.inProject('regi.txt'), 'régi\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'régi\n');
  p.git('add', '.');
  p.git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'fájlok');
  writeFileSync(p.inProject('regi.txt'), 'módosított\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'előkészített\n');
  p.git('add', 'elokeszitett.txt');
  writeFileSync(p.inProject('uj fajl.txt'), 'új\n');
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/research.md'), 'kutatás\n');

  const run = await p.inTerminal(t, ['001'], QUESTION);
  const output = plain(run.output());
  const warning = 'Figyelem: nem commitolt fájlok. A commitba nem kerülnek bele, de az új branchre átjönnek:';
  assert.ok(output.includes(warning), output);
  const [, afterWarning = ''] = output.split(warning);
  const listed = afterWarning.split(question('master'))[0]!;
  for (const file of ['regi.txt', 'elokeszitett.txt', 'uj fajl.txt']) {
    assert.match(listed, new RegExp(`^\\s+.*${file}$`, 'm'), listed);
  }
  assert.doesNotMatch(listed, /docs\/drafts/);
  // A figyelmeztetés az összefoglaló után, a kérdés előtt van.
  assert.ok(output.indexOf('Mentés: ') < output.indexOf(warning));
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K32
test('K32: „n” válaszra nem ment, 0-s kóddal kilép, nem jön létre és nem vált branchet', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], QUESTION);
  run.type('n\n');
  assert.equal(await run.exit(), 0);
  assert.match(
    run.output(),
    /Nem mentettem\. Ha másik branchről kell leágaznia, válts rá \(git switch <branch>\), és futtasd újra\./,
  );
  assert.equal(p.state(), before);
});

// K33
test('K33: Ctrl+C a kérdésnél: „Kiléptél, nem mentettem.”, 130-as kód, nem jön létre branch', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], QUESTION);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.match(run.output(), /Kiléptél, nem mentettem\./);
  assert.equal(p.state(), before);
});

// K34
test('K34: puszta Enterre újra kérdez, és nem ment', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], QUESTION);
  run.type('\n');
  await run.waitFor(/Jó így, mentsem\? \(i\/n\)[\s\S]*Jó így, mentsem\? \(i\/n\)/);
  assert.equal(p.state(), before);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.equal(p.state(), before);
});

// K35
test('K35: ismeretlen válaszra („talán”) újra kérdez, és nem ment', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], QUESTION);
  run.type('talán\n');
  await run.waitFor(/talán[\s\S]*Jó így, mentsem\? \(i\/n\)/);
  assert.equal(count(plain(run.output()), QUESTION_TEXT), 2);
  assert.equal(p.state(), before);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.equal(p.state(), before);
});

// --- A súgó ---

// K85
test('K85: a súgóban ott a plan:save sora, a mentett terv commitját is említi, --rename nélkül', (t) => {
  const p = setup(t);
  const result = spawnSync(process.execPath, [adfBin, '--help'], { cwd: p.project, encoding: 'utf8' });
  assert.equal(result.status, 0);
  const lines = result.stdout.split('\n');
  const start = lines.findIndex((line) => line.includes('plan:save [vázlat vagy név]'));
  assert.ok(start >= 0, result.stdout);
  // A leírás a sor folytatása, a következő parancsig.
  const next = lines.findIndex((line, i) => i > start && /^  \S/.test(line));
  const description = lines.slice(start, next < 0 ? undefined : next).join('\n');
  assert.match(description, /mentett terv/);
  assert.match(description, /commit/);
  assert.doesNotMatch(result.stdout, /--rename/);
});

// --- Névadás ---

const STARTS = 'A tervnek még nincs típusa, neve vagy mérete. Az ügynök javasol egyet.';
const ACCEPT = /Elfogadod\? \(i = igen, vagy írd meg, mit változtatnál; kilépés: Ctrl\+C\)/;
const ACCEPT_TEXT = 'Elfogadod? (i = igen, vagy írd meg, mit változtatnál; kilépés: Ctrl+C)';
const SESSION = 'nevado-1';
const TITLE_ONLY = PLAN.replace('type: feature\n', '').replace('name: kereses\n', '').replace('size: M\n', '');
const unusable = (reason: string, id = '001') =>
  `A névadó ügynök nem adott használható javaslatot: ${reason}. A fejlécbe a tervezővel is beírathatod: pnpm adf plan:start ${id}`;

// A claude -p --output-format json válasza egy javaslattal.
const proposal = (type: string, name: string, size: string, reason = 'Mert ez illik hozzá.') => ({
  type: 'result',
  subtype: 'success',
  is_error: false,
  result: '',
  session_id: SESSION,
  structured_output: { type, name, size, reason },
});
const shown = (type: string, name: string, size: string, reason = 'Mert ez illik hozzá.') =>
  `Javaslat: típus ${type}, név ${name}, méret ${size}. ${reason}`;

// Minden körben pontosan ezek a kapcsolók, pozicionális prompt nélkül; a további körökben a --resume is.
function assertNamingArgs(args: string[], resume?: string) {
  const schemaAt = args.indexOf('--json-schema') + 1;
  assert.ok(schemaAt > 0, JSON.stringify(args));
  assert.deepEqual(args, [
    '-p',
    ...(resume ? ['--resume', resume] : []),
    '--output-format',
    'json',
    '--json-schema',
    args[schemaAt],
    '--tools',
    '',
    '--strict-mcp-config',
  ]);
  const schema = JSON.parse(args[schemaAt]!) as { type: string; required: string[] };
  assert.equal(schema.type, 'object');
  assert.deepEqual([...schema.required].sort(), ['name', 'reason', 'size', 'type']);
}

const NAMING_GUIDE = readFileSync(join(adfRoot, 'skills/adf-plan/naming-guide.hu.md'), 'utf8');

// K16
test('K16: a fejlécben nincs name: kiírja, hogy az ügynök javasol, és elindul a névadás; addig nem jön létre branch', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('name: kereses\n', ''));
  p.answers([proposal('feature', 'kereses', 'M')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(STARTS), output);
  assert.ok(output.includes(shown('feature', 'kereses', 'M')), output);
  assert.equal(p.claudeCalls().length, 1);
  assert.equal(p.state(), before);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.equal(p.state(), before);
});

// K17
test('K17: van name és size, de nincs type: ugyanaz az üzenet, és elindul a névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature\n', ''));
  p.answers([proposal('fix', 'kereses', 'M')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(STARTS), output);
  assert.ok(output.includes(shown('fix', 'kereses', 'M')), output);
  assert.equal(p.claudeCalls().length, 1);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K21
test('K21: van type és name, de nincs size: ugyanaz az üzenet, és elindul a névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', ''));
  p.answers([proposal('feature', 'kereses', 'S')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(STARTS), output);
  assert.ok(output.includes(shown('feature', 'kereses', 'S')), output);
  assert.equal(p.claudeCalls().length, 1);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K52
test('K52: csak title van, „i”-vel elfogadom: egy javaslat, egy kérdés; a fejlécbe bekerül a három sor, a terv többi része változatlan, és jön az összefoglaló és a kérdés', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'kereses', 'M')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  // Az első kör: az útmutató, és a teljes terv a standard bemeneten.
  const [call] = p.claudeCalls();
  assertNamingArgs(call!.args);
  assert.ok(call!.stdin.includes(NAMING_GUIDE), 'az útmutató a promptban van');
  assert.ok(call!.stdin.includes(TITLE_ONLY), 'a teljes terv a promptban van');
  run.type('i\n');
  await run.waitFor(QUESTION);
  const output = plain(run.output());
  assert.equal(count(output, 'Javaslat: '), 1);
  assert.equal(count(output, ACCEPT_TEXT), 1);
  assert.ok(output.includes(`${summary('master', '001', 'feature', 'kereses')}\n${question('master')}`), output);
  // A hiányzó sorok a title után, a terv többi része bájtra ugyanaz.
  assert.equal(readFileSync(p.inProject('docs/drafts/001/plan.md'), 'utf8'), PLAN);
  assert.equal(p.claudeCalls().length, 1);
  assert.equal(p.git('branch', '--format=%(refname:short)').trim(), 'master');
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K53
test('K53: szöveges válasz: ugyanabban a beszélgetésben az ügynökhöz megy, új javaslat jön, a fejléc addig nem változik', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'kereses', 'M'), proposal('fix', 'kereses', 'M', 'Javítás lett.')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  run.type('legyen fix\n');
  await run.waitFor(/Javítás lett\.[\s\S]*Elfogadod\?/);
  const calls = p.claudeCalls();
  assert.equal(calls.length, 2);
  assertNamingArgs(calls[1]!.args, SESSION);
  assert.ok(calls[1]!.stdin.includes('legyen fix'), calls[1]!.stdin);
  assert.ok(plain(run.output()).includes(shown('fix', 'kereses', 'M', 'Javítás lett.')));
  assert.equal(p.state(), before);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.equal(p.state(), before);
});

// K54
test('K54: Ctrl+C a javaslatnál: „Kiléptél, nem mentettem.”, 130-as kód, a terv nem változik, nem jön létre branch', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'kereses', 'M')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.match(run.output(), /Kiléptél, nem mentettem\./);
  assert.equal(p.state(), before);
});

// K55
test('K55: puszta Enterre újra kérdez, nem fogad el, és nem kér új javaslatot', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'kereses', 'M')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  run.type('\n');
  await run.waitFor(/Elfogadod\?[\s\S]*Elfogadod\?/);
  assert.equal(p.claudeCalls().length, 1);
  assert.equal(p.state(), before);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
  assert.equal(p.state(), before);
});

// K56
test('K56: a name már megvolt: a javaslat mindhárom értéket egyben mutatja, a meglévő nevet változatlanul, és elfogadáskor a meglévő sort nem írja át', async (t) => {
  const p = setup(t);
  // A meglévő sor szándékosan idézőjeles: ha az adf átírná, a különbség látszana.
  const given = TITLE_ONLY.replace('---\n\n', 'name: "kereses"\n---\n\n');
  p.writePlan('001', given);
  p.answers([proposal('feature', 'kereses', 'S')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const [call] = p.claudeCalls();
  assert.match(call!.stdin, /kereses/);
  assert.ok(plain(run.output()).includes(shown('feature', 'kereses', 'S')));
  assert.doesNotMatch(run.output(), /típus\?|méret\?|Milyen/);
  run.type('i\n');
  await run.waitFor(QUESTION);
  assert.equal(count(plain(run.output()), ACCEPT_TEXT), 1);
  assert.equal(
    readFileSync(p.inProject('docs/drafts/001/plan.md'), 'utf8'),
    TITLE_ONLY.replace('title: Keresés a jegyzetekben\n', 'title: Keresés a jegyzetekben\ntype: feature\nsize: S\n').replace(
      '---\n\n',
      'name: "kereses"\n---\n\n',
    ),
  );
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K57
test('K57: 200 KB-nál nagyobb tervnél is elindul a névadás, a teljes terv a standard bemeneten megy át, nem argumentumként', async (t) => {
  const p = setup(t);
  const big = TITLE_ONLY + 'Egy hosszú sor a tervben, ékezetekkel: árvíztűrő tükörfúrógép.\n'.repeat(4000);
  assert.ok(Buffer.byteLength(big) > 200 * 1024);
  p.writePlan('001', big);
  p.answers([proposal('feature', 'kereses', 'M')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  assert.doesNotMatch(run.output(), /Argument list too long|E2BIG/);
  const [call] = p.claudeCalls();
  assertNamingArgs(call!.args);
  assert.ok(call!.stdin.includes(big), 'a teljes terv a standard bemeneten');
  assert.ok(call!.args.every((arg) => !arg.includes('árvíztűrő')), 'a terv nincs az argumentumok között');
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K58
test('K58: a javasolt név foglalt: a felhasználó nem látja, az adf az okkal együtt új javaslatot kér', async (t) => {
  const p = setup(t);
  p.git('branch', 'feature/foglalt');
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'foglalt', 'M'), proposal('feature', 'kereses', 'M')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(shown('feature', 'kereses', 'M')), output);
  assert.doesNotMatch(output, /név foglalt/);
  assert.equal(count(output, 'Javaslat: '), 1);
  const calls = p.claudeCalls();
  assert.equal(calls.length, 2);
  assertNamingArgs(calls[1]!.args, SESSION);
  assert.match(calls[1]!.stdin, /feature\/foglalt/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K59
test('K59: a javasolt név sérti a névszabályt: nem mutatja, új javaslatot kér', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'Keresés Új', 'M'), proposal('feature', 'kereses', 'M')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(shown('feature', 'kereses', 'M')), output);
  assert.doesNotMatch(output, /Keresés Új/);
  const calls = p.claudeCalls();
  assert.equal(calls.length, 2);
  assertNamingArgs(calls[1]!.args, SESSION);
  assert.match(calls[1]!.stdin, /Keresés Új/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K60
test('K60: a javaslat egy meglévő fejlécértéket megváltoztat: nem mutatja, új javaslatot kér', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', ''));
  p.answers([proposal('fix', 'kereses', 'M'), proposal('feature', 'masik', 'M'), proposal('feature', 'kereses', 'L')]);
  const run = await p.inTerminal(t, ['001'], ACCEPT);
  const output = plain(run.output());
  assert.ok(output.includes(shown('feature', 'kereses', 'L')), output);
  assert.equal(count(output, 'Javaslat: '), 1);
  const calls = p.claudeCalls();
  assert.equal(calls.length, 3);
  assert.match(calls[1]!.stdin, /type/);
  assert.match(calls[2]!.stdin, /name/);
  run.type('\x03');
  assert.equal(await run.exit(), 130);
});

// K61
test('K61: háromszor egymás után használhatatlan: hibával megáll, a terv nem változik, nem jön létre branch', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([proposal('feature', 'Rossz Név', 'M')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], /A fejlécbe a tervezővel is beírathatod/);
  assert.equal(await run.exit(), 1);
  const output = plain(run.output());
  assert.match(output, /A névadó ügynök nem adott használható javaslatot: .*Rossz Név.*\. A fejlécbe a tervezővel is beírathatod: pnpm adf plan:start 001/);
  assert.doesNotMatch(output, /Javaslat: |Elfogadod/);
  assert.equal(p.claudeCalls().length, 3);
  assert.equal(p.state(), before);
});

// K62
test('K62: a claude válaszában is_error igaz: a claude hibájával megáll, nem kér új javaslatot', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([{ type: 'result', subtype: 'success', is_error: true, result: 'Elfogyott a keret', session_id: SESSION }]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], /A fejlécbe a tervezővel is beírathatod/);
  assert.equal(await run.exit(), 1);
  assert.ok(plain(run.output()).includes(unusable('Elfogyott a keret')), run.output());
  assert.equal(p.claudeCalls().length, 1);
  assert.equal(p.state(), before);
});

// K63
test('K63: a claude válaszában nincs structured_output: „nincs strukturált válasz”, 1-es kód', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  p.answers([{ type: 'result', subtype: 'success', is_error: false, result: 'Szerintem kereses.', session_id: SESSION }]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], /A fejlécbe a tervezővel is beírathatod/);
  assert.equal(await run.exit(), 1);
  assert.ok(plain(run.output()).includes(unusable('nincs strukturált válasz')), run.output());
  assert.equal(p.claudeCalls().length, 1);
  assert.equal(p.state(), before);
});

// K64
test('K64: nincs claude parancs: a telepítésre mutat, 1-es kód, a terv nem változik, nem jön létre branch', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY);
  const bin = join(p.base, 'csak-git');
  mkdirSync(bin);
  for (const command of ['git', 'script']) {
    symlinkSync(execFileSync('which', [command], { encoding: 'utf8' }).trim(), join(bin, command));
  }
  symlinkSync(process.execPath, join(bin, 'node'));
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], /Útmutató: https:\/\/code\.claude\.com\/docs/, { PATH: bin });
  assert.equal(await run.exit(), 1);
  assert.match(
    plain(run.output()),
    /Nem található a claude parancs\. Telepíteni kell a Claude Code-ot, utána próbáld újra\.\nÚtmutató: https:\/\/code\.claude\.com\/docs/,
  );
  assert.equal(p.state(), before);
});

// --- Névadás: a fejléc-, a foglaltsági és az értékhibáknál NEM indul el ---

// Terminálból, hiányzó mezővel futtatja, hogy a névadás elindulhasson, ha a sorrend rossz volna.
async function noNaming(t: TestContext, p: Project, error: RegExp) {
  p.answers([proposal('feature', 'kereses', 'M')]);
  const before = p.state();
  const run = await p.inTerminal(t, ['001'], error);
  assert.equal(await run.exit(), 1);
  assert.doesNotMatch(run.output(), /Az ügynök javasol|Javaslat: /);
  assert.deepEqual(p.claudeCalls(), [], 'az ál-claude nem indulhat');
  assert.equal(p.state(), before);
}
const MISSING_HEADER = /A tervnek nincs fejléce vagy title sora/;

test('K11 (névadás): nincs fejléc: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', '# Terv\n\nSzöveg.\n');
  await noNaming(t, p, MISSING_HEADER);
});

test('K12 (névadás): nincs záró --- sor: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', '---\ntitle: Keresés\n\n## Cél\n');
  await noNaming(t, p, MISSING_HEADER);
});

test('K13 (névadás): nincs title sor: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', '---\ntype: feature\n---\n\n## Cél\n');
  await noNaming(t, p, MISSING_HEADER);
});

test('K14 (névadás): ismeretlen fejlécmező: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', TITLE_ONLY.replace('---\n\n', 'status: kész\n---\n\n'));
  await noNaming(t, p, /ezek nem: status/);
});

test('K20 (névadás): a size rossz, a name hiányzik: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('name: kereses\n', '').replace('size: M', 'size: XL'));
  await noNaming(t, p, /A size értéke S, M vagy L lehet, most: XL/);
});

test('K23 (névadás): van type és name, nincs size, és foglalt a feature/<név>: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('size: M\n', ''));
  p.git('branch', 'feature/kereses');
  await noNaming(t, p, /A név foglalt, ez foglalja: feature\/kereses branch/);
});

test('K24 (névadás): csak title és name van, és foglalt a fix/<név>: nem indul névadás', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature\n', '').replace('size: M\n', ''));
  p.git('branch', 'fix/kereses');
  await noNaming(t, p, /A név foglalt, ez foglalja: fix\/kereses branch/);
});

// --- Mentés ---

const DRAFT_SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const OLD_SESSION = '0b6c2f4e-1111-4222-8333-944455556666';
// A mentett plan.md: a type és a name sor nélkül, a fejléc végén a base sorral, máshol bájtra a vázlat.
const savedPlan = (base: string, plan = PLAN) =>
  plan.replace(/^type: .*\n/m, '').replace(/^name: .*\n/m, '').replace('\n---\n\n', `\nbase: ${base}\n---\n\n`);
const SAVED_TEXT = (type: 'feature' | 'fix', name: string) =>
  `Mentve a ${type}/${name} branchre: docs/${type === 'feature' ? 'features' : 'fixes'}/${name}/`;
const COMMIT_FAILED = 'Nem mentettem: a commit nem sikerült. Minden visszaállt.';
const SWITCH_FAILED = 'Nem mentettem: a branch létrehozása nem sikerült. Semmi nem változott.';

// Terminálból elindítja a 001 vázlat mentését, és „i”-vel válaszol a kérdésre.
async function save(t: TestContext, p: Project, cwd = p.project) {
  const run = await p.inTerminal(t, ['001'], QUESTION, {}, cwd);
  run.type('i\n');
  const code = await run.exit();
  return { code, output: plain(run.output()) };
}

// A beszélgetés-azonosító helye a git közös könyvtárában.
const sessionFile = (p: Project, type = 'feature', name = 'kereses') => p.inProject('.git/adf/sessions', `${type}-${name}`);
const writeSessionFile = (p: Project, content: string) => {
  mkdirSync(p.inProject('.git/adf/sessions'), { recursive: true });
  writeFileSync(sessionFile(p), content);
};

// Egy pre-commit hook az ideiglenes repóban, amely a commitot megállítja.
function failingHook(p: Project, body = 'echo "hook: a commit tilos" >&2\nexit 1\n') {
  const hook = p.inProject('.git/hooks/pre-commit');
  mkdirSync(p.inProject('.git/hooks'), { recursive: true });
  writeFileSync(hook, `#!/bin/sh\n${body}`);
  chmodSync(hook, 0o755);
}

// A HEAD commitjában változott fájlok.
const committedFiles = (p: Project) => p.git('show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean).sort();
const branchNow = (p: Project, cwd = p.project) =>
  execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd, env: p.env, encoding: 'utf8' }).trim();

// K36
test('K36: „i” válaszra a feature/<név> branchre ment: egy commit „<név>: terv”, a fejlécben base, a vázlat eltűnik', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const masterHead = p.git('rev-parse', 'master').trim();
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.equal(p.git('rev-list', 'master..HEAD').trim().split('\n').length, 1);
  assert.equal(p.git('rev-parse', 'HEAD^').trim(), masterHead);
  assert.equal(p.git('log', '-1', '--format=%s').trim(), 'kereses: terv');
  assert.deepEqual(committedFiles(p), ['docs/features/kereses/plan.md']);
  const committed = p.git('show', 'HEAD:docs/features/kereses/plan.md');
  assert.equal(committed, savedPlan('master'));
  assert.doesNotMatch(committed, /^(type|name):/m);
  assert.equal(readFileSync(p.inProject('docs/features/kereses/plan.md'), 'utf8'), savedPlan('master'));
  assert.ok(!existsSync(p.inProject('docs/drafts/001')), 'a vázlat mappája eltűnt');
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trim(), '');
  assert.ok(output.includes(`${SAVED_TEXT('feature', 'kereses')}\nMost ezen a branchen állsz.`), output);
});

// K37
test('K37: az adf-development branchről mentve a fejlécben base: adf-development, és a branch annak végéről indul', async (t) => {
  const p = setup(t);
  p.git('switch', '-q', '-c', 'adf-development');
  p.git('commit', '-q', '--allow-empty', '-m', 'fejlesztés');
  const devHead = p.git('rev-parse', 'HEAD').trim();
  p.writePlan('001', PLAN);
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.equal(p.git('rev-parse', 'HEAD^').trim(), devHead);
  assert.equal(p.git('show', 'HEAD:docs/features/kereses/plan.md'), savedPlan('adf-development'));
});

// K38
test('K38: type fix: a fix/<név> branchre, a docs/fixes/<név>/ mappába ment', async (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/fixes/regi'), { recursive: true });
  writeFileSync(p.inProject('docs/fixes/regi/plan.md'), 'régi\n');
  p.git('add', '.');
  p.git('commit', '-q', '-m', 'régi javítás');
  const fixPlan = PLAN.replace('type: feature', 'type: fix');
  p.writePlan('001', fixPlan);
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'fix/kereses');
  assert.equal(p.git('log', '-1', '--format=%s').trim(), 'kereses: terv');
  assert.deepEqual(committedFiles(p), ['docs/fixes/kereses/plan.md']);
  assert.equal(p.git('show', 'HEAD:docs/fixes/kereses/plan.md'), savedPlan('master', fixPlan));
  assert.ok(!existsSync(p.inProject('docs/features')), 'nem a features alá ment');
  assert.ok(output.includes(`${SAVED_TEXT('fix', 'kereses')}\nMost ezen a branchen állsz.`), output);
});

// K39
test('K39: type fix, és még nincs docs/fixes/: létrejön, és a mentés sikerül', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature', 'type: fix'));
  assert.ok(!existsSync(p.inProject('docs/fixes')));
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'fix/kereses');
  assert.deepEqual(committedFiles(p), ['docs/fixes/kereses/plan.md']);
  assert.ok(output.includes(SAVED_TEXT('fix', 'kereses')), output);
});

// K40
test('K40: research.md átkerül és commitba kerül, a .session nem; a tartalma a sessions/feature-<név> fájlba kerül', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/research.md'), 'kutatás\n');
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.deepEqual(committedFiles(p), ['docs/features/kereses/plan.md', 'docs/features/kereses/research.md']);
  assert.equal(readFileSync(p.inProject('docs/features/kereses/research.md'), 'utf8'), 'kutatás\n');
  assert.ok(!existsSync(p.inProject('docs/features/kereses/.session')), 'a .session nincs a célmappában');
  assert.equal(p.git('ls-tree', '-r', '--name-only', 'HEAD').includes('.session'), false);
  assert.equal(readFileSync(sessionFile(p), 'utf8').trim(), DRAFT_SESSION);
});

// K41
test('K41: a vázlatban nincs .session: a mentés sikerül, a sessions/feature-<név> fájl nem jön létre', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.ok(!existsSync(sessionFile(p)), 'nem jött létre azonosító-fájl');
});

// K42
test('K42: nincs .session, de van régi sessions/feature-<név> fájl: a régi törlődik', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeSessionFile(p, OLD_SESSION + '\n');
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.ok(!existsSync(sessionFile(p)), 'nem maradt idegen azonosító');
});

// K43
test('K43: van .session és régi sessions/feature-<név> fájl is: a vázlat azonosítója kerül bele', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  writeSessionFile(p, OLD_SESSION + '\n');
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(readFileSync(sessionFile(p), 'utf8').trim(), DRAFT_SESSION);
});

// K44
test('K44: worktree-ből az azonosító a közös sessions/ mappába kerül; a worktree vált, a fő mappa nem', async (t) => {
  const p = setup(t);
  const worktree = join(p.base, 'munkafa');
  p.git('worktree', 'add', '-q', '-b', 'masik', worktree);
  mkdirSync(join(worktree, 'docs/drafts/001'), { recursive: true });
  writeFileSync(join(worktree, 'docs/drafts/001/plan.md'), PLAN);
  writeFileSync(join(worktree, 'docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  const { code, output } = await save(t, p, worktree);
  assert.equal(code, 0, output);
  assert.equal(readFileSync(sessionFile(p), 'utf8').trim(), DRAFT_SESSION);
  assert.ok(!existsSync(p.inProject('.git/worktrees/munkafa/adf')), 'nem a worktree saját git-könyvtárába');
  assert.equal(branchNow(p, worktree), 'feature/kereses');
  assert.equal(branchNow(p), 'master');
  assert.ok(existsSync(join(worktree, 'docs/features/kereses/plan.md')));
  assert.ok(!existsSync(p.inProject('docs')), 'a fő mappába nem került semmi');
});

// K45
test('K45: a módosított, új és előkészített fájlok nem kerülnek a commitba, és az új branchen ugyanúgy állnak', async (t) => {
  const p = setup(t);
  writeFileSync(p.inProject('regi.txt'), 'régi\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'régi\n');
  p.git('add', '.');
  p.git('commit', '-q', '-m', 'fájlok');
  writeFileSync(p.inProject('regi.txt'), 'módosított\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'előkészített\n');
  p.git('add', 'elokeszitett.txt');
  writeFileSync(p.inProject('uj.txt'), 'új\n');
  p.writePlan('001', PLAN);
  const status = () => p.git('status', '--porcelain', '--untracked-files=all', '--', '.', ':!docs');
  const staged = () => p.git('diff', '--cached', '--', '.', ':!docs');
  const statusBefore = status();
  const stagedBefore = staged();
  assert.match(statusBefore, /^ M regi\.txt$/m);
  assert.match(statusBefore, /^M  elokeszitett\.txt$/m);
  assert.match(statusBefore, /^\?\? uj\.txt$/m);

  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.deepEqual(committedFiles(p), ['docs/features/kereses/plan.md']);
  assert.equal(status(), statusBefore);
  assert.equal(staged(), stagedBefore);
  assert.equal(readFileSync(p.inProject('regi.txt'), 'utf8'), 'módosított\n');
});

// Visszaállás után minden pontosan a futtatás előtti: branch, HEAD, index, fájlok (a vázlat .session-jével együtt).
async function restored(t: TestContext, p: Project, run?: (r: Awaited<ReturnType<Project['inTerminal']>>) => Promise<void>) {
  const before = p.state();
  const r = await p.inTerminal(t, ['001'], QUESTION);
  r.type('i\n');
  if (run) await run(r);
  const code = await r.exit();
  const output = plain(r.output());
  assert.equal(code, 1, output);
  assert.ok(output.includes(COMMIT_FAILED), output);
  assert.equal(branchNow(p), 'master');
  assert.equal(p.git('branch', '--list', 'feature/*', 'fix/*').trim(), '', 'az új branch nem maradt meg');
  assert.equal(p.git('diff', '--cached', '--name-only').trim(), '', 'az indexben nem maradt semmi');
  assert.equal(p.state(), before);
  return output;
}

// K46
test('K46: a commitot egy hook megállítja: a hook kimenete, „Minden visszaállt.”, és minden a futtatás előtti', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  failingHook(p);
  const output = await restored(t, p);
  assert.ok(output.indexOf('hook: a commit tilos') >= 0, output);
  assert.ok(output.indexOf('hook: a commit tilos') < output.indexOf(COMMIT_FAILED), output);
  assert.equal(readFileSync(p.inProject('docs/drafts/001/plan.md'), 'utf8'), PLAN);
  assert.equal(readFileSync(p.inProject('docs/drafts/001/.session'), 'utf8'), DRAFT_SESSION + '\n');
  assert.ok(!existsSync(sessionFile(p)), 'nem jött létre azonosító-fájl');
  assert.ok(!existsSync(p.inProject('docs/features')), 'a docs/features/ nem maradt meg');
});

// K47
test('K47: hook megállítja, és régi sessions/feature-<név> fájl volt: a futtatás előtti tartalma marad', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  writeSessionFile(p, OLD_SESSION + '\n');
  failingHook(p);
  await restored(t, p);
  assert.equal(readFileSync(sessionFile(p), 'utf8'), OLD_SESSION + '\n');
});

// K48
test('K48: type fix, nem volt docs/fixes/, és a hook megállítja: a docs/fixes/ nem marad meg', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN.replace('type: feature', 'type: fix'));
  failingHook(p);
  await restored(t, p);
  assert.ok(!existsSync(p.inProject('docs/fixes')), 'a docs/fixes/ nem maradt meg');
  assert.ok(existsSync(p.inProject('docs/drafts/001/plan.md')));
});

// K49
test('K49: Ctrl+C a commit-hook alatt: a hook leáll, „Minden visszaállt.”, és az adf nem áll le félúton', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  failingHook(p, 'echo "hook fut"\nsleep 30\n');
  const output = await restored(t, p, async (r) => {
    await r.waitFor(/hook fut/);
    r.type('\x03');
  });
  assert.doesNotMatch(output, /Kiléptél/);
  assert.ok(!existsSync(sessionFile(p)), 'nem jött létre azonosító-fájl');
  assert.equal(readFileSync(p.inProject('docs/drafts/001/.session'), 'utf8'), DRAFT_SESSION + '\n');
});

// K50
test('K50: nincs .session, van régi sessions/feature-<név> fájl, és a hook megállítja: a régi fájl az eredeti tartalommal visszakerül', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeSessionFile(p, OLD_SESSION + '\n');
  failingHook(p);
  await restored(t, p);
  assert.equal(readFileSync(sessionFile(p), 'utf8'), OLD_SESSION + '\n');
});

// K51
test('K51: a git switch -c hibát ad (zárolt ref): a git kimenete, „Semmi nem változott.”, nem jön létre se branch, se azonosító-fájl', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  mkdirSync(p.inProject('.git/refs/heads/feature'), { recursive: true });
  writeFileSync(p.inProject('.git/refs/heads/feature/kereses.lock'), '');
  const before = p.state();
  const r = await p.inTerminal(t, ['001'], QUESTION);
  r.type('i\n');
  const code = await r.exit();
  const output = plain(r.output());
  assert.equal(code, 1, output);
  // A git saját hibaüzenete a zárolófájlról, utána az adf üzenete.
  assert.match(output, /kereses\.lock/);
  assert.ok(output.includes(SWITCH_FAILED), output);
  assert.ok(output.indexOf('kereses.lock') < output.indexOf(SWITCH_FAILED), output);
  assert.equal(branchNow(p), 'master');
  assert.equal(p.state(), before);
  assert.ok(!existsSync(sessionFile(p)), 'nem jött létre azonosító-fájl');
});

// --- Mentett terv commitja ---

// A mentett terv fejléce: title, size, base.
const SAVED = savedPlan('master');
const SAVED_DIR = (type: 'feature' | 'fix' = 'feature') => `docs/${type === 'feature' ? 'features' : 'fixes'}/kereses`;
const SAVED_COMMIT_FAILED = 'Nem mentettem: a commit nem sikerült. A terv változásai megmaradtak.';
const missingSavedHeader = (dir = SAVED_DIR()) =>
  `A tervnek nincs fejléce vagy title sora: ${dir}/plan.md. A fejléc mintája: ${TEMPLATE}`;

// A <type>/kereses branchre vált, és ott commitolja a mentett tervet (mint egy korábbi plan:save).
// A files a terv mellé kerülő további fájlok, ugyanabba a commitba.
function onSavedBranch(p: Project, type: 'feature' | 'fix' = 'feature', files: Record<string, string> = {}) {
  const dir = SAVED_DIR(type);
  p.git('switch', '-q', '-c', `${type}/kereses`);
  mkdirSync(p.inProject(dir), { recursive: true });
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED);
  for (const [file, content] of Object.entries(files)) writeFileSync(p.inProject(dir, file), content);
  p.git('add', '.');
  p.git('commit', '-q', '-m', 'kereses: terv');
  return dir;
}

// A terv módosítása a munkafában.
const editPlan = (p: Project, dir = SAVED_DIR(), text = 'Új sor.\n') =>
  writeFileSync(p.inProject(dir, 'plan.md'), readFileSync(p.inProject(dir, 'plan.md'), 'utf8') + text);

const branches = (p: Project) => p.git('for-each-ref', '--format=%(refname)', 'refs/heads');

// Ellenőrzi, hogy pontosan egy új, „kereses: terv módosítása” commit lett a branchen, a files fájlokkal.
function committedOnce(p: Project, head: string, files: string[]) {
  assert.equal(p.git('rev-list', `${head}..HEAD`).trim().split('\n').length, 1);
  assert.equal(p.git('rev-parse', 'HEAD^').trim(), head);
  assert.equal(p.git('log', '-1', '--format=%s').trim(), 'kereses: terv módosítása');
  assert.deepEqual(committedFiles(p), files);
}

// K65
test('K65: mentett terv a saját branchén: egy commit „<név>: terv módosítása”, csak a mappa változásai, kérdés nélkül', async (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  editPlan(p);
  const head = p.git('rev-parse', 'HEAD').trim();
  const refs = branches(p);
  const run = await p.inTerminal(t, ['kereses'], /Mentve a /);
  const code = await run.exit();
  const output = plain(run.output());
  assert.equal(code, 0, output);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.ok(output.includes(SAVED_TEXT('feature', 'kereses')), output);
  assert.doesNotMatch(output, /mentsem\?|\(i\/n\)|Menthető vázlatok|Most ezen a branchen állsz/);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.equal(branches(p), refs, 'nem jött létre branch');
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trim(), '');
});

// K66
test('K66: a terv a docs/fixes/<név>/ alatt, a fix/<név> branchen: ugyanígy a fix/<név> branchre commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p, 'fix');
  editPlan(p, dir);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.ok(result.stdout.includes(SAVED_TEXT('fix', 'kereses')), result.stdout);
  assert.equal(branchNow(p), 'fix/kereses');
});

// K67
test('K67: új research.md és .session a mappában: a research.md a commitba kerül, a .session nem', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'research.md'), 'kutatás\n');
  writeFileSync(p.inProject(dir, '.session'), DRAFT_SESSION + '\n');
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/research.md`]);
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trim(), `?? ${dir}/.session`);
});

// K68
test('K68: a .session követett fájl, és módosult: a változása nem kerül a commitba, módosítva marad', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p, 'feature', { '.session': OLD_SESSION + '\n' });
  writeFileSync(p.inProject(dir, '.session'), DRAFT_SESSION + '\n');
  editPlan(p);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.equal(p.git('show', `HEAD:${dir}/.session`), OLD_SESSION + '\n');
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trim(), `M ${dir}/.session`);
  assert.equal(readFileSync(p.inProject(dir, '.session'), 'utf8'), DRAFT_SESSION + '\n');
});

// K69
test('K69: más módosított és előkészített fájlok nem kerülnek a commitba, és utána is ugyanúgy állnak', (t) => {
  const p = setup(t);
  writeFileSync(p.inProject('regi.txt'), 'régi\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'régi\n');
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject('regi.txt'), 'módosított\n');
  writeFileSync(p.inProject('elokeszitett.txt'), 'előkészített\n');
  p.git('add', 'elokeszitett.txt');
  writeFileSync(p.inProject('uj.txt'), 'új\n');
  editPlan(p);
  const status = () => p.git('status', '--porcelain', '--untracked-files=all', '--', '.', ':!docs');
  const staged = () => p.git('diff', '--cached', '--', '.', ':!docs');
  const statusBefore = status();
  const stagedBefore = staged();
  assert.match(statusBefore, /^ M regi\.txt$/m);
  assert.match(statusBefore, /^M  elokeszitett\.txt$/m);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.equal(status(), statusBefore);
  assert.equal(staged(), stagedBefore);
});

// K70
test('K70: a terv mappájában nincs változás (csak a .session): „Nincs mit menteni”, 0-s kód, nem készül commit', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  // A .session nem számít változásnak.
  writeFileSync(p.inProject(dir, '.session'), DRAFT_SESSION + '\n');
  const before = p.state();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Nincs mit menteni: a docs\/features\/kereses\/ nem változott\./);
  assert.doesNotMatch(result.stdout + result.stderr, /mentsem\?|Mentve/);
  assert.equal(p.state(), before);
});

// K71
test('K71: nem a terv saját branchén állok: a váltás parancsát mutatja, nem vált, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  p.git('switch', '-q', 'master');
  p.git('switch', '-q', '-c', 'masik');
  // A munkafában a terv mappája nincs meg (a masik branchen nincs ott), de a branch igen.
  assert.ok(!existsSync(p.inProject(dir)));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(
    result.stderr.includes(
      'Ez a terv a feature/kereses branchre van mentve, de most ezen állsz: masik. Válts rá (git switch feature/kereses), és futtasd újra.',
    ),
    result.stderr,
  );
  assert.equal(branchNow(p), 'masik');
});

// K72
test('K72: detached HEAD: a váltás parancsát mutatja, nem vált, nem commitol', (t) => {
  const p = setup(t);
  onSavedBranch(p);
  p.git('switch', '-q', '--detach', 'master');
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(
    result.stderr.includes(
      'Nem állsz branchen. Ez a terv a feature/kereses branchre van mentve: válts rá (git switch feature/kereses), és futtasd újra.',
    ),
    result.stderr,
  );
});

// K73
test('K73: a fejlécben az útvonallal egyező type és name: hiba, nem commitol, a két sort nem törli', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace('size: M\n', 'type: feature\nname: kereses\nsize: M\n'));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(
    result.stderr.includes(
      'A mentett terv fejlécében csak title, size és base lehet, ezek nem: type, name. Javítsd kézzel, és futtasd újra.',
    ),
    result.stderr,
  );
  assert.match(readFileSync(p.inProject(dir, 'plan.md'), 'utf8'), /^type: feature\nname: kereses$/m);
});

// K74
test('K74: más ismeretlen fejlécmező a mentett tervben: megnevezi, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace('size: M\n', 'size: M\nstatus: kész\n'));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(
    result.stderr.includes(
      'A mentett terv fejlécében csak title, size és base lehet, ezek nem: status. Javítsd kézzel, és futtasd újra.',
    ),
    result.stderr,
  );
});

// K75
test('K75: a mentett plan.md első sora nem ---: a fejléc mintájára mutat, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace(/^---\n/, ''));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(result.stderr.includes(missingSavedHeader()), result.stderr);
});

// K76
test('K76: a mentett plan.md-ben nincs záró --- sor: ugyanaz az üzenet, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace('base: master\n---\n', 'base: master\n'));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(result.stderr.includes(missingSavedHeader()), result.stderr);
});

// K77
test('K77: a mentett terv fejlécében nincs title sor: ugyanaz az üzenet, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace(/^title: .*\n/m, ''));
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(result.stderr.includes(missingSavedHeader()), result.stderr);
});

// K78
test('K78: a mentett terv fejlécéből hiányzik a size: „most: hiányzik”, nem indul névadás, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace('size: M\n', ''));
  p.answers([proposal('feature', 'kereses', 'M')]);
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(result.stderr.includes('A size értéke S, M vagy L lehet, most: hiányzik'), result.stderr);
  assert.deepEqual(p.claudeCalls(), [], 'az ál-claude nem indulhat');
});

// K79
test('K79: a mentett terv size értéke XL: megnevezi, nem indul névadás, nem commitol', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject(dir, 'plan.md'), SAVED.replace('size: M', 'size: XL'));
  p.answers([proposal('feature', 'kereses', 'M')]);
  const result = failsWithoutChange(p, ['kereses']);
  assert.ok(result.stderr.includes('A size értéke S, M vagy L lehet, most: XL'), result.stderr);
  assert.deepEqual(p.claudeCalls(), [], 'az ál-claude nem indulhat');
});

// K80
test('K80: a bemenet nem terminál: ugyanúgy commitol, nem áll meg és nem kérdez', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  editPlan(p);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.ok(result.stdout.includes(SAVED_TEXT('feature', 'kereses')), result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /terminál|mentsem\?/);
});

// A hook előtti állapot: a mappában és máshol is van előkészített és csak módosított változás, és egy új fájl.
function stagedMix(p: Project) {
  const dir = onSavedBranch(p);
  writeFileSync(p.inProject('masik.txt'), 'régi\n');
  p.git('add', 'masik.txt');
  p.git('commit', '-q', '-m', 'másik');
  editPlan(p, dir, 'Előkészített sor.\n');
  p.git('add', `${dir}/plan.md`);
  editPlan(p, dir, 'Csak módosított sor.\n');
  writeFileSync(p.inProject(dir, 'research.md'), 'kutatás\n');
  writeFileSync(p.inProject('masik.txt'), 'előkészített\n');
  p.git('add', 'masik.txt');
  return dir;
}

// Az index pontos tartalma (a blobok azonosítójával) és a munkafa.
const indexAndTree = (p: Project) => [p.git('ls-files', '-s'), p.git('diff', '--cached'), p.state()].join('\n');

// K81
test('K81: a commitot egy hook megállítja: a hook kimenete, „A terv változásai megmaradtak.”, az index a futtatás előtti', (t) => {
  const p = setup(t);
  const dir = stagedMix(p);
  failingHook(p);
  const planBefore = readFileSync(p.inProject(dir, 'plan.md'), 'utf8');
  const before = indexAndTree(p);
  const result = p.adf(['kereses']);
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 1, output);
  assert.ok(output.includes('hook: a commit tilos'), output);
  assert.ok(result.stderr.indexOf('hook: a commit tilos') < result.stderr.indexOf(SAVED_COMMIT_FAILED), output);
  assert.ok(result.stderr.includes(SAVED_COMMIT_FAILED), output);
  assert.equal(indexAndTree(p), before);
  assert.equal(readFileSync(p.inProject(dir, 'plan.md'), 'utf8'), planBefore);
  assert.match(p.git('status', '--porcelain', '--untracked-files=all'), new RegExp(`^\\?\\? ${dir}/research\\.md$`, 'm'));
});

// K82
test('K82: Ctrl+C a commit-hook alatt: a hook leáll, ugyanaz a kimenet és kód, mint K81-ben, az index a futtatás előtti', async (t) => {
  const p = setup(t);
  stagedMix(p);
  failingHook(p, 'echo "hook fut"\nsleep 30\n');
  const before = indexAndTree(p);
  const run = await p.inTerminal(t, ['kereses'], /hook fut/);
  run.type('\x03');
  const code = await run.exit();
  const output = plain(run.output());
  assert.equal(code, 1, output);
  assert.ok(output.includes(SAVED_COMMIT_FAILED), output);
  assert.doesNotMatch(output, /Kiléptél/);
  assert.equal(indexAndTree(p), before);
});

// K83
test('K83: argumentum nélkül, a feature/<név> branchen: a mentett tervet commitolja, a vázlatlista nem jelenik meg', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  editPlan(p);
  p.writePlan('001', PLAN.replace('kereses', 'masik'));
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf([]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.ok(result.stdout.includes(SAVED_TEXT('feature', 'kereses')), result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /Menthető vázlatok|A vázlatok:/);
  assert.ok(existsSync(p.inProject('docs/drafts/001/plan.md')));
});

// K84
test('K84: azonos nevű vázlat is van: a mentett tervet commitolja, a vázlat nem mozdul', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p);
  editPlan(p);
  p.writePlan('kereses', PLAN);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.equal(readFileSync(p.inProject('docs/drafts/kereses/plan.md'), 'utf8'), PLAN);
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trim(), '?? docs/drafts/kereses/plan.md');
});

// --- Teljes út ---

// K87
test('K87: vázlat mentése, módosítás, majd argumentum nélküli plan:save: két commit, kérdés és lista nélkül a másodiknál', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  writeFileSync(p.inProject('docs/drafts/001/.session'), DRAFT_SESSION + '\n');
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  editPlan(p);
  const result = p.adf([]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(result.stdout.includes(SAVED_TEXT('feature', 'kereses')), result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /mentsem\?|Menthető vázlatok|A vázlatok:/);
  assert.equal(branchNow(p), 'feature/kereses');
  assert.deepEqual(p.git('log', '--format=%s', 'master..HEAD').trim().split('\n'), ['kereses: terv módosítása', 'kereses: terv']);
  for (const commit of ['HEAD', 'HEAD^']) {
    const files = p.git('show', '--name-only', '--format=', commit).split('\n').filter(Boolean);
    assert.ok(files.length > 0 && files.every((file) => file.startsWith('docs/features/kereses/')), files.join(', '));
  }
  assert.ok(!existsSync(p.inProject('docs/drafts/001')), 'a vázlat mappája nincs meg');
  assert.equal(readFileSync(sessionFile(p), 'utf8').trim(), DRAFT_SESSION);
});

// --- A jóváhagyási napló kihagyása (a plan-approve terve; a fenti, előtag nélküli K-számok a plan-save tervéi) ---

const LOG = 'approvals.jsonl';
const LOG_ROW = `{"date":"2026-12-20","type":"plan","blob":"${'1'.repeat(40)}"}\n`;
const FORGED_ROW = `{"date":"2026-12-21","type":"plan","blob":"${'2'.repeat(40)}"}\n`;
// Az üzenet tördelése nem számít, a szövege szóról szóra igen.
const flat = (text: string) => plain(text).replace(/\s+/g, ' ').trim();
const logWarning = (dir: string) =>
  `Figyelem: az approvals.jsonl módosult, de nincs commitolva, ezért kimaradt a mentésből: ${dir}/${LOG}. Amíg így van, a plan:approve nem fut le. Vond vissza, vagy ha te javítottad kézzel, commitold.`;
const onlyLogChanged = (dir: string) => `Nincs mit menteni: a ${dir}/ mappában csak az approvals.jsonl változott.`;

// A napló állapota: a munkafában, az indexben és a HEAD-ben.
const logState = (p: Project, dir: string) => {
  const file = `${dir}/${LOG}`;
  return {
    status: p.git('status', '--porcelain', '--untracked-files=all', '--', file).trimEnd(),
    content: existsSync(p.inProject(file)) ? readFileSync(p.inProject(file), 'utf8') : undefined,
    index: p.git('ls-files', '-s', '--', file),
    head: p.git('ls-tree', 'HEAD', '--', file),
  };
};

interface LogChange {
  name: string;
  // A git status várt jele: ebből látszik, hogy az előkészítés tényleg az, aminek a neve mondja.
  status: string;
  change: (p: Project, file: string) => void;
}

const writeLog = (p: Project, file: string, content: string) => writeFileSync(p.inProject(file), content);
// A már commitolt napló változásai.
const MODIFIED_LOG: LogChange[] = [
  { name: 'módosult', status: ' M', change: (p, file) => writeLog(p, file, LOG_ROW + FORGED_ROW) },
  {
    name: 'csak előkészített',
    status: 'M ',
    change: (p, file) => {
      writeLog(p, file, LOG_ROW + FORGED_ROW);
      p.git('add', file);
    },
  },
  {
    name: 'előkészített, és utána újra módosult',
    status: 'MM',
    change: (p, file) => {
      writeLog(p, file, LOG_ROW + FORGED_ROW);
      p.git('add', file);
      writeLog(p, file, FORGED_ROW);
    },
  },
  { name: 'törölt', status: ' D', change: (p, file) => rmSync(p.inProject(file)) },
];
// A még sosem commitolt napló.
const NEW_LOG: LogChange[] = [
  { name: 'új', status: '??', change: (p, file) => writeLog(p, file, FORGED_ROW) },
  {
    name: 'új, előkészített',
    status: 'A ',
    change: (p, file) => {
      writeLog(p, file, FORGED_ROW);
      p.git('add', file);
    },
  },
];

// Terminálban futtatja, ahol kérdezni is tudna: magától kell kilépnie.
async function withoutQuestion(t: TestContext, p: Project, args: string[]) {
  const run = await p.inTerminal(t, args, /\S/);
  const code = await Promise.race([run.exit(), run.waitFor(/\(i\/n\)/).then(() => 'kérdezett')]);
  return { code, output: flat(run.output()) };
}

// A terv mentése változott napló mellett: a commitban csak a files van, a napló érintetlen, a figyelmeztetés az utolsó.
function savesWithoutLog(p: Project, dir: string, { status, change }: LogChange, files: string[], args = ['kereses'], cwd?: string) {
  change(p, `${dir}/${LOG}`);
  const before = logState(p, dir);
  assert.equal(before.status.slice(0, 2), status);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(args, cwd);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, files);
  assert.deepEqual(logState(p, dir), before);
  const branch = branchNow(p);
  assert.ok(flat(result.stdout).endsWith(`Mentve a ${branch} branchre: ${dir}/ ${logWarning(dir)}`), result.stdout);
  assert.equal(p.git('status', '--porcelain', '--untracked-files=all').trimEnd(), before.status, 'más változás nem marad');
}

test('plan-approve/K54: csak a plan.md változott, a napló commitolva van: ment, figyelmeztetés nélkül, a napló nem változik', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
  editPlan(p);
  const before = logState(p, dir);
  const head = p.git('rev-parse', 'HEAD').trim();
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  committedOnce(p, head, [`${dir}/plan.md`]);
  assert.ok(flat(result.stdout).endsWith(SAVED_TEXT('feature', 'kereses')), result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /Figyelem|approvals/);
  assert.deepEqual(logState(p, dir), before);
  assert.equal(before.content, LOG_ROW);
});

test('plan-approve/K55: a plan.md mellett a commitolt napló is változott: a napló kimarad, és figyelmeztet', async (t) => {
  for (const log of MODIFIED_LOG) {
    await t.test(log.name, (t) => {
      const p = setup(t);
      const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
      editPlan(p);
      savesWithoutLog(p, dir, log, [`${dir}/plan.md`]);
    });
  }
  await t.test('előkészített plan.md, és a mappa más fájlja is változott: az is bekerül', (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
    editPlan(p);
    p.git('add', `${dir}/plan.md`);
    writeFileSync(p.inProject(dir, 'research.md'), 'kutatás\n');
    savesWithoutLog(p, dir, MODIFIED_LOG[0]!, [`${dir}/plan.md`, `${dir}/research.md`]);
  });
  await t.test('a plan.md nem változott, csak a mappa más fájlja és a napló', (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
    writeFileSync(p.inProject(dir, 'research.md'), 'kutatás\n');
    savesWithoutLog(p, dir, MODIFIED_LOG[0]!, [`${dir}/research.md`]);
  });
  await t.test('fix branchen, almappából, név nélkül indítva', (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'fix', { [LOG]: LOG_ROW });
    editPlan(p, dir);
    savesWithoutLog(p, dir, MODIFIED_LOG[0]!, [`${dir}/plan.md`], [], p.inProject('docs'));
  });
  await t.test('terminálban sem kérdez', async (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
    editPlan(p);
    writeLog(p, `${dir}/${LOG}`, LOG_ROW + FORGED_ROW);
    const { code, output } = await withoutQuestion(t, p, ['kereses']);
    assert.equal(code, 0, output);
    assert.ok(output.endsWith(`${SAVED_TEXT('feature', 'kereses')} ${logWarning(dir)}`), output);
    assert.deepEqual(committedFiles(p), [`${dir}/plan.md`]);
  });
});

test('plan-approve/K56: a plan.md mellett új, még sosem commitolt napló van: kimarad, és figyelmeztet', async (t) => {
  for (const log of NEW_LOG) {
    await t.test(log.name, (t) => {
      const p = setup(t);
      const dir = onSavedBranch(p);
      editPlan(p);
      savesWithoutLog(p, dir, log, [`${dir}/plan.md`]);
    });
  }
});

test('plan-approve/K57: csak a napló változott: nincs mit menteni, figyelmeztet, nem készül commit', async (t) => {
  const nothingSaved = (p: Project, dir: string) => {
    const before = indexAndTree(p);
    const result = p.adf(['kereses']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(flat(result.stdout), `${onlyLogChanged(dir)} ${logWarning(dir)}`);
    assert.equal(result.stderr, '');
    assert.equal(indexAndTree(p), before);
  };
  for (const log of [...MODIFIED_LOG, ...NEW_LOG]) {
    await t.test(log.name, (t) => {
      const p = setup(t);
      const dir = onSavedBranch(p, 'feature', MODIFIED_LOG.includes(log) ? { [LOG]: LOG_ROW } : {});
      log.change(p, `${dir}/${LOG}`);
      assert.equal(logState(p, dir).status.slice(0, 2), log.status);
      nothingSaved(p, dir);
    });
  }
  await t.test('a .session most sem számít változásnak', (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
    writeFileSync(p.inProject(dir, '.session'), DRAFT_SESSION + '\n');
    writeLog(p, `${dir}/${LOG}`, LOG_ROW + FORGED_ROW);
    nothingSaved(p, dir);
  });
  await t.test('terminálban sem kérdez', async (t) => {
    const p = setup(t);
    const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
    writeLog(p, `${dir}/${LOG}`, LOG_ROW + FORGED_ROW);
    const before = indexAndTree(p);
    const { code, output } = await withoutQuestion(t, p, ['kereses']);
    assert.equal(code, 0, output);
    assert.equal(output, `${onlyLogChanged(dir)} ${logWarning(dir)}`);
    assert.equal(indexAndTree(p), before);
  });
});

test('plan-approve: ha a terv mappájában semmi nem változott, a régi üzenet marad; egy másik terv naplója nem számít', (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/features/masik'), { recursive: true });
  writeLog(p, `docs/features/masik/${LOG}`, LOG_ROW);
  const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
  writeLog(p, `docs/features/masik/${LOG}`, LOG_ROW + FORGED_ROW);
  const before = indexAndTree(p);
  const result = p.adf(['kereses']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(flat(result.stdout), `Nincs mit menteni: a ${dir}/ nem változott.`);
  assert.equal(indexAndTree(p), before);
});

test('plan-approve: ha a mentett terv commitja nem sikerül, nincs figyelmeztetés, és az előkészített napló is érintetlen', (t) => {
  const p = setup(t);
  const dir = onSavedBranch(p, 'feature', { [LOG]: LOG_ROW });
  editPlan(p);
  writeLog(p, `${dir}/${LOG}`, LOG_ROW + FORGED_ROW);
  p.git('add', `${dir}/${LOG}`);
  failingHook(p);
  const before = indexAndTree(p);
  const result = p.adf(['kereses']);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(flat(result.stderr).endsWith(SAVED_COMMIT_FAILED), result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /Figyelem/);
  assert.equal(indexAndTree(p), before);
});

const draftLogError = (id = '001') =>
  `Nem mentettem: a vázlat mappájában approvals.jsonl van: docs/drafts/${id}/${LOG}. Vázlatot nem lehet jóváhagyni, ezért ez a napló nem érvényes. Töröld, és futtasd újra.`;

test('plan-approve/K58: a vázlat mappájában napló van: hibával megáll, nem kérdez, semmi nem változik', async (t) => {
  // A névadás előtt is, a fejléc hibája előtt is, és üres naplónál is.
  const cases = [
    { name: 'teljes fejléc', plan: PLAN, log: LOG_ROW },
    { name: 'üres napló', plan: PLAN, log: '' },
    { name: 'hiányos fejléc: névadás sem indul', plan: TITLE_ONLY, log: LOG_ROW },
    { name: 'fejléc nélküli terv: a napló hibája jön előbb', plan: '# Terv\n', log: LOG_ROW },
  ];
  for (const { name, plan, log } of cases) {
    await t.test(name, async (t) => {
      const p = setup(t);
      p.writePlan('001', plan);
      writeLog(p, `docs/drafts/001/${LOG}`, log);
      p.answers([proposal('feature', 'kereses', 'M')]);
      const result = failsWithoutChange(p, ['001']);
      assert.equal(flat(result.stderr), draftLogError());
      assert.equal(result.stdout, '');
      const before = p.state();
      const { code, output } = await withoutQuestion(t, p, ['001']);
      assert.equal(code, 1, output);
      assert.equal(output, draftLogError());
      assert.equal(p.state(), before);
      assert.deepEqual(p.claudeCalls(), [], 'az ál-claude nem indulhat');
    });
  }
  await t.test('gitignore-olt vázlatnál is', (t) => {
    const p = setup(t);
    writeFileSync(p.inProject('.gitignore'), 'docs/drafts/\n');
    p.writePlan('001', PLAN);
    writeLog(p, `docs/drafts/001/${LOG}`, LOG_ROW);
    assert.equal(flat(failsWithoutChange(p, ['001']).stderr), draftLogError());
  });
  await t.test('a listából választott vázlatnál is', async (t) => {
    const p = setup(t);
    p.writePlan('001', PLAN);
    writeLog(p, `docs/drafts/001/${LOG}`, LOG_ROW);
    const before = p.state();
    const run = await p.inTerminal(t, [], LIST_PROMPT);
    run.type('1\n');
    const code = await Promise.race([run.exit(), run.waitFor(/\(i\/n\)/).then(() => 'kérdezett')]);
    assert.equal(code, 1, run.output());
    assert.ok(flat(run.output()).endsWith(draftLogError()), run.output());
    assert.equal(p.state(), before);
  });
});

test('plan-approve: plan.md nélküli vázlatnál a napló mellett is a hiányzó terv hibája jön', (t) => {
  const p = setup(t);
  mkdirSync(p.inProject('docs/drafts/001'), { recursive: true });
  writeLog(p, `docs/drafts/001/${LOG}`, LOG_ROW);
  assert.equal(flat(failsWithoutChange(p, ['001']).stderr), 'Ebben a vázlatban nincs terv: docs/drafts/001/plan.md');
});

test('plan-approve: egy másik vázlat naplója nem állítja meg a mentést', async (t) => {
  const p = setup(t);
  p.writePlan('001', PLAN);
  p.writePlan('002', PLAN.replace('kereses', 'masik'));
  writeLog(p, `docs/drafts/002/${LOG}`, LOG_ROW);
  const { code, output } = await save(t, p);
  assert.equal(code, 0, output);
  assert.deepEqual(committedFiles(p), ['docs/features/kereses/plan.md']);
});
