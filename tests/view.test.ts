import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { listDrafts, nextDraftId } from '../src/drafts.ts';
import { viewTarget } from '../skills/adf-plan-review/view.mjs';

const adfRoot = join(import.meta.dirname, '..');
// A docs/drafts/001 (plan:save) tervének pillanatképe: 87 K-sor, 9 rész, 7 lépés.
const fixture = join(import.meta.dirname, 'fixtures/k-view-plan.md');

// Egy projekt a skill linkjével, ahogy élesben: a szkript a .claude/skills linken át fut.
function project(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'adf-view-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, '.claude/skills'), { recursive: true });
  symlinkSync(join(adfRoot, 'skills/adf-plan-review'), join(root, '.claude/skills/adf-plan-review'));
  const write = (dir: string, text: string) => {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, 'plan.md'), text);
  };
  const view = (dir: string, flags: string[] = []) =>
    spawnSync(process.execPath, ['.claude/skills/adf-plan-review/view.mjs', ...flags, dir], { cwd: root, encoding: 'utf8' });
  return { root, write, view };
}

// A törzs a szkript nélkül: a cellákhoz előre legyártott kártyák a szkriptben vannak.
const body = (html: string) => html.slice(0, html.indexOf('<script>'));
const cellsOf = (html: string) =>
  Object.fromEntries([...html.matchAll(/data-cell="([cu][\d-]+)" aria-expanded="false">([\d/]+)</g)].map((m) => [m[1], m[2]]));

// Egyszerű szerkezeti ellenőrzés: a nem üres elemek nyitó és záró címkéi párban vannak.
function assertBalanced(html: string) {
  const voids = new Set(['meta', 'br', 'link', 'img', 'input', 'hr']);
  const stack: string[] = [];
  const text = html.replace(/<script>[\s\S]*?<\/script>/, '').replace(/<style>[\s\S]*?<\/style>/, '');
  for (const m of text.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/g)) {
    const [, closing, tag] = m as unknown as [string, string, string];
    if (voids.has(tag)) continue;
    if (!closing) stack.push(tag);
    else assert.equal(stack.pop(), tag, `rossz záró címke: </${tag}>`);
  }
  assert.deepEqual(stack, []);
}

const plan = (steps: string, acceptance: string, open = '') => `---
title: Próba
---

## Lépések
<!-- adf:steps — Each step. -->

${steps}

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria. -->

${acceptance}

## Nyitott kérdések
<!-- adf:open-questions — Must be empty before approval. -->
${open}`;

const SMALL_ACCEPTANCE = `### Mentés (K1–K3)

- HA a felhasználó elmenti az űrlapot,
  - **K1:** alapeset → az adat bekerül, „Mentve” felirat
  - **K2:** … ÉS üres a név → „Hiányzik a név” hiba, NEM ment
- **K3:** HA túl hosszú a név → „Túl hosszú” hiba, 1-es kód, NEM ment

### Törlés (K4)

- **K4:** HA törlöm → eltűnik, NEM marad nyoma`;

test('a terv pillanatképéből hibátlan, önálló HTML készül, a vázlat nevével, a .views mappába', (t) => {
  const p = project(t);
  mkdirSync(join(p.root, 'docs/drafts/001'), { recursive: true });
  copyFileSync(fixture, join(p.root, 'docs/drafts/001/plan.md'));
  const result = p.view('docs/drafts/001');
  assert.equal(result.status, 0, result.stderr);
  const out = join(p.root, 'docs/drafts/.views/001.html');
  assert.match(result.stdout, new RegExp(`A K-nézet elkészült: ${out.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(result.stdout, /87 K-sor, 9 rész, 7 lépés\./);

  const html = readFileSync(out, 'utf8');
  assert.match(html, /^<!DOCTYPE html>/);
  assertBalanced(html);
  // Semmi nem múlik a hoveren, és nincs külső függőség.
  assert.doesNotMatch(html, /\stitle=/);
  assert.doesNotMatch(html, /:hover/);
  assert.doesNotMatch(html, /\s(src|href)=|@import|url\(/);
  assert.match(html, /Gépileg készült a plan\.md-ből \(<code>docs\/drafts\/001\/plan\.md<\/code>\), \d{4}-\d\d-\d\d \d\d:\d\d\. Nem szerkeszthető: az igazság a plan\.md\./);

  // Minden K-sor pontosan egyszer szerepel a részek kártyáin.
  const cards = [...body(html).matchAll(/data-k="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual([...cards].sort((a, b) => a - b), Array.from({ length: 87 }, (_, i) => i + 1));

  assert.deepEqual(cellsOf(html), {
    'c0-0': '4/4',
    'c1-1': '4/4',
    'c2-0': '16/20',
    'c2-1': '1/20',
    'c2-2': '10/20',
    'c3-1': '7/7',
    'c3-5': '1/7',
    'c4-3': '16/16',
    'c4-5': '1/16',
    'c5-2': '13/13',
    'c6-4': '20/20',
    'c6-5': '2/20',
    'c7-0': '2/2',
    'c8-4': '1/1',
  });
  assert.match(html, /<p class="allok">Minden K-sort lefed egy lépés\.<\/p>/);
  assert.doesNotMatch(html, /<th>nincs lefedve<\/th>/);
  assert.match(html, /<th><span class="no">1\.<\/span>Parancs váza<\/th>/);
});

test('lefedetlen K-sornál megjelenik a „nincs lefedve” oszlop, a mondat nem', (t) => {
  const p = project(t);
  p.write('docs/drafts/002', plan('### 1. Mentés\n<!-- adf:step -->\n\n<!-- adf:covers --> Lefedi: K1–K3\n', SMALL_ACCEPTANCE));
  const result = p.view('docs/drafts/002');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Egyetlen lépés sem fedi le: K4/);
  const html = readFileSync(join(p.root, 'docs/drafts/.views/002.html'), 'utf8');
  assertBalanced(html);
  assert.match(html, /<th>nincs lefedve<\/th>/);
  assert.doesNotMatch(html, /Minden K-sort lefed egy lépés/);
  assert.deepEqual(cellsOf(html), { 'c0-0': '3/3', u1: '1' });
  // A csoportcím, az alapeset és a piros NEM a kártyán.
  assert.match(html, /<div class="g">HA a felhasználó elmenti az űrlapot…<\/div>/);
  assert.match(html, /<b>alapeset<\/b>/);
  assert.match(html, /<span class="nem">NEM<\/span> ment/);
  assert.match(html, /<span class="tag">kód 1<\/span>/);
});

test('nyitott kérdésnél a nézet nem készül el', (t) => {
  const p = project(t);
  p.write('docs/drafts/003', plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n', SMALL_ACCEPTANCE, '\n- Mi legyen a gomb neve?\n'));
  const result = p.view('docs/drafts/003');
  assert.equal(result.status, 2);
  assert.match(result.stdout, /még van kérdés, ezért a nézet nem készült el/);
  assert.equal(existsSync(join(p.root, 'docs/drafts/.views')), false);
  // Nyitott kérdés nélkül nincs sáv.
  p.write('docs/drafts/004', plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n', SMALL_ACCEPTANCE));
  assert.equal(p.view('docs/drafts/004').status, 0);
  assert.doesNotMatch(readFileSync(join(p.root, 'docs/drafts/.views/004.html'), 'utf8'), /class="open"/);
});

test('a --open-ok kapcsolóval nyitott kérdésnél is elkészül, és a tetején sáv mondja meg, hány kérdés van', (t) => {
  const p = project(t);
  p.write('docs/drafts/003', plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n', SMALL_ACCEPTANCE, '\n- Mi legyen a gomb neve?\n  - részlet\n- Kell-e megerősítés?\n'));
  const result = p.view('docs/drafts/003', ['--open-ok']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /A tervben még 2 nyitott kérdés van/);
  const html = readFileSync(join(p.root, 'docs/drafts/.views/003.html'), 'utf8');
  assertBalanced(html);
  assert.match(html, /<h1>Próba<\/h1>\n<p class="open" role="status">Még 2 nyitott kérdés van a tervben/);
});

// A jelölő csak a sor elején, kódblokkon kívül álló HTML-megjegyzés.
test('a két jelölő korábbi említése nem téveszti meg: a valódi részek K-sorai és kérdései számítanak', (t) => {
  const p = project(t);
  const mentions = {
    '011': 'Az `adf:acceptance` és az `adf:open-questions` jelölőt keressük.',
    '012': 'A `<!-- adf:acceptance -->` és a `<!-- adf:open-questions -->` jelölőt keressük.',
    '013': '```\n<!-- adf:acceptance -->\n<!-- adf:open-questions -->\n```',
    '015': '<!-- lásd az adf:acceptance és az adf:open-questions részt -->',
  };
  for (const [id, mention] of Object.entries(mentions)) {
    // Az említés után álló lista nem kérdés.
    const steps = `### 1. Mentés\n\n${mention}\n\n- egy\n- kettő\n- három\n\n<!-- adf:covers --> Lefedi: K1–K4\n`;
    p.write(`docs/drafts/${id}`, plan(steps, SMALL_ACCEPTANCE));
    const result = p.view(`docs/drafts/${id}`);
    assert.equal(result.status, 0, `${mention}\n${result.stdout}${result.stderr}`);
    assert.match(result.stdout, /4 K-sor, 2 rész, 1 lépés\./);
    assert.deepEqual(cellsOf(readFileSync(join(p.root, `docs/drafts/.views/${id}.html`), 'utf8')), { 'c0-0': '3/3', 'c1-0': '1/1' });

    p.write(`docs/drafts/${id}`, plan(steps, SMALL_ACCEPTANCE, '\n- Mi legyen a gomb neve?\n- Kell-e megerősítés?\n'));
    assert.match(p.view(`docs/drafts/${id}`, ['--open-ok']).stdout, /A tervben még 2 nyitott kérdés van/, mention);
  }
});

test('a kódblokkban álló „## ” sor egyik részt sem zárja le: az utána jövő K-sorok és kérdések is számítanak', (t) => {
  const p = project(t);
  const block = '```\n## Példa cím\n```';
  p.write(
    'docs/drafts/014',
    plan(
      '### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n',
      SMALL_ACCEPTANCE.replace('### Törlés', `${block}\n\n### Törlés`),
      `\n- Mi legyen a gomb neve?\n\n${block}\n\n- Kell-e megerősítés?\n`,
    ),
  );
  const result = p.view('docs/drafts/014', ['--open-ok']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /4 K-sor, 2 rész, 1 lépés\./);
  assert.match(result.stdout, /A tervben még 2 nyitott kérdés van/);
  assert.deepEqual(cellsOf(readFileSync(join(p.root, 'docs/drafts/.views/014.html'), 'utf8')), { 'c0-0': '3/3', 'c1-0': '1/1' });
});

// A felhasználó döntése (2026-12-28): az elemző azt látja, amit az olvasó a megjelenített tervben.
const COVERS_ALL = '### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n';

test('a több soros megjegyzésben álló „## ” sor, K-sor, lépés és kérdés nem számít, az utána jövők igen; a kódblokkban álló <!-- nem megjegyzés', (t) => {
  const p = project(t);
  const hidden = '<!--\n## Régi rész\n### 9. Régi lépés\n- **K9:** HA régi → régi\n- Régi kérdés?\n```\n-->';
  const fence = '```\n<!--\n```';
  const acceptance = SMALL_ACCEPTANCE.replace('### Törlés', `${hidden}\n\n${fence}\n\n### Törlés`);
  p.write('docs/drafts/016', plan(`${COVERS_ALL}\n${hidden}\n`, acceptance, `\n${hidden}\n`));
  // Nyitott kérdés csak a megjegyzésben van: a nézet --open-ok nélkül is elkészül.
  const result = p.view('docs/drafts/016');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /4 K-sor, 2 rész, 1 lépés\./);
  const html = readFileSync(join(p.root, 'docs/drafts/.views/016.html'), 'utf8');
  assert.deepEqual(cellsOf(html), { 'c0-0': '3/3', 'c1-0': '1/1' });
  assert.doesNotMatch(html, /Régi/i);

  p.write('docs/drafts/016', plan(COVERS_ALL, acceptance, `\n- Egy?\n${hidden}\n- Kettő?\n`));
  assert.match(p.view('docs/drafts/016', ['--open-ok']).stdout, /A tervben még 2 nyitott kérdés van/);
});

test('a megjegyzés tartalma a sor többi szövege mellett sem jelenik meg, és nem számít K-sornak vagy lépésnek', (t) => {
  const p = project(t);
  const acceptance = SMALL_ACCEPTANCE.replace('### Törlés (K4)', '<!-- régi:\n- **K9:** HA régi → régi --> Folytatás.\n\n### Törlés (K4) <!-- rejtett cím -->')
    .replace('HA törlöm →', 'HA törlöm <!-- rejtett → feltétel --> →')
    .replace('NEM marad nyoma', 'NEM marad nyoma <!-- rejtett eredmény -->');
  const steps = `### 1. Mentés <!-- rejtett lépés -->\n\n<!-- adf:covers --> Lefedi: K1–K4\n\n<!-- régi:\n### 9. Régi lépés --> Folytatás.\n`;
  p.write('docs/drafts/017', plan(steps, acceptance));
  const result = p.view('docs/drafts/017');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /4 K-sor, 2 rész, 1 lépés\./);
  const html = readFileSync(join(p.root, 'docs/drafts/.views/017.html'), 'utf8');
  assert.doesNotMatch(html, /rejtett|régi/i);
  // A megjegyzésben álló nyíl nem vágja ketté a K-sort.
  assert.match(body(html), /<div>HA törlöm\s*<\/div><div>→ eltűnik, <span class="nem">NEM<\/span> marad nyoma\s*<\/div>/);
});

test('a backtickben álló <!-- nem kezd megjegyzést: megjelenik, és az utána jövő K-sorok és kérdések számítanak', (t) => {
  const p = project(t);
  const acceptance = SMALL_ACCEPTANCE.replace('üres a név', 'a név `<!--`');
  p.write('docs/drafts/018', plan(COVERS_ALL, acceptance, '\n- Maradjon a `<!--`?\n- Kettő?\n'));
  const result = p.view('docs/drafts/018', ['--open-ok']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /4 K-sor, 2 rész, 1 lépés\./);
  assert.match(result.stdout, /A tervben még 2 nyitott kérdés van/);
  assert.match(readFileSync(join(p.root, 'docs/drafts/.views/018.html'), 'utf8'), /a név <code>&lt;!--<\/code>/);
});

// Mint az eLearningben: a projekt csak ezt az egy skillt linkeli, a node_modules-on át, láncolt linkekkel.
test('az adf-plan-visualize két linken át is előbb számoz, aztán nyitott kérdéssel is elkészíti a nézetet', (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'adf-visualize-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'node_modules/.pnpm/adf/node_modules'), { recursive: true });
  symlinkSync(adfRoot, join(root, 'node_modules/.pnpm/adf/node_modules/agentic-development-framework'));
  symlinkSync('.pnpm/adf/node_modules/agentic-development-framework', join(root, 'node_modules/agentic-development-framework'));
  mkdirSync(join(root, '.claude/skills'), { recursive: true });
  symlinkSync('../../node_modules/agentic-development-framework/skills/adf-plan-visualize', join(root, '.claude/skills/adf-plan-visualize'));
  mkdirSync(join(root, 'docs/drafts/005'), { recursive: true });
  const file = join(root, 'docs/drafts/005/plan.md');
  writeFileSync(file, plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K7, K9\n', '- **K7:** HA egy → kész\n- **K9:** HA kettő → kész', '\n- Kérdés?\n'));
  const run = spawnSync(process.execPath, ['.claude/skills/adf-plan-visualize/visualize.mjs', 'docs/drafts/005'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /Új számot kapott 2 K-sor/);
  assert.match(run.stdout, /A K-nézet elkészült: .*005\.html/);
  assert.match(run.stdout, /Megnyitás: file:\/\/\/.*005\.html/);
  assert.match(readFileSync(file, 'utf8'), /Lefedi: K1, K2/);
  const html = readFileSync(join(root, 'docs/drafts/.views/005.html'), 'utf8');
  assert.match(html, /Még 1 nyitott kérdés van/);
  assert.match(html, /<b>K2<\/b>/);
});

test('mentett tervnél a nézet neve <feature|fix>-<név>; más mappánál hiba', (t) => {
  const p = project(t);
  const text = plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n', SMALL_ACCEPTANCE);
  p.write('docs/features/kereses', text);
  p.write('docs/fixes/gomb', text);
  assert.equal(p.view('docs/features/kereses').status, 0);
  assert.equal(p.view('docs/fixes/gomb/plan.md').status, 0);
  assert.ok(existsSync(join(p.root, 'docs/drafts/.views/feature-kereses.html')));
  assert.ok(existsSync(join(p.root, 'docs/drafts/.views/fix-gomb.html')));

  p.write('mashol', text);
  const wrong = p.view('mashol');
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /nem docs\/drafts\/<vázlat>/);
  assert.equal(viewTarget('/p/docs/drafts/007').file, '/p/docs/drafts/.views/007.html');
});

test('a pontos kezdetű mappa nem vázlat, és a következő sorszámot sem befolyásolja', (t) => {
  const p = project(t);
  mkdirSync(join(p.root, 'docs/drafts/.views'), { recursive: true });
  writeFileSync(join(p.root, 'docs/drafts/.views/001.html'), '<!DOCTYPE html>');
  assert.deepEqual(listDrafts(p.root), []);
  assert.equal(nextDraftId(p.root), '001');
  p.write('docs/drafts/001', '---\ntitle: Egy\n---\n');
  assert.deepEqual(listDrafts(p.root).map((d) => d.id), ['001']);
});

// Mint az eLearningben, csak az adf-plan linkjével: az S méretű út a saját belépőjén át, nyitott kérdésnél megtagadva.
test('az adf-plan belépője két linken át is elkészíti a nézetet, nyitott kérdésnél nem, és a --open-ok-t nem fogadja el', (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'adf-plan-view-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'node_modules/.pnpm/adf/node_modules'), { recursive: true });
  symlinkSync(adfRoot, join(root, 'node_modules/.pnpm/adf/node_modules/agentic-development-framework'));
  symlinkSync('.pnpm/adf/node_modules/agentic-development-framework', join(root, 'node_modules/agentic-development-framework'));
  mkdirSync(join(root, '.claude/skills'), { recursive: true });
  symlinkSync('../../node_modules/agentic-development-framework/skills/adf-plan', join(root, '.claude/skills/adf-plan'));
  const write = (dir: string, open = '') => {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, 'plan.md'), plan('### 1. Mentés\n\n<!-- adf:covers --> Lefedi: K1–K4\n', SMALL_ACCEPTANCE, open));
  };
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ['.claude/skills/adf-plan/view.mjs', ...args], { cwd: root, encoding: 'utf8' });
  write('docs/drafts/006');
  const ok = run('docs/drafts/006');
  assert.equal(ok.status, 0, ok.stderr);
  assert.ok(existsSync(join(root, 'docs/drafts/.views/006.html')));
  write('docs/drafts/007', '\n- Kérdés?\n');
  assert.equal(run('docs/drafts/007').status, 2);
  assert.equal(run('--open-ok', 'docs/drafts/007').status, 1);
  assert.equal(existsSync(join(root, 'docs/drafts/.views/007.html')), false);
});
