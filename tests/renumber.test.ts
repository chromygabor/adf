import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { compress, renumber } from '../skills/adf-plan-renumber/renumber.mjs';

const script = join(import.meta.dirname, '../skills/adf-plan-renumber/renumber.mjs');

// Egy terv a lépésekkel és a „Kész, ha…” résszel; a K-sorok a megadott számokkal.
function plan(steps: string, acceptance: string, extra = '') {
  return `---
title: Próba
---

## Cél és rögzített döntések
<!-- adf:goal — List decisions. -->

${extra}

## Lépések
<!-- adf:steps — Each step. -->

${steps}

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria as K1, K2… -->

${acceptance}

## Nyitott kérdések
<!-- adf:open-questions — Must be empty. -->
`;
}

const covers = (list: string) => `### 1. Lépés\n<!-- adf:step -->\n\n<!-- adf:covers --> Lefedi: ${list}\n`;
const kLine = (n: number, text = `eset ${n}`) => `- **K${n}:** HA ${text} → kész`;

test('a K-sorok a megjelenés sorrendjében kapnak számot, a hivatkozások követik őket', () => {
  const result = renumber(plan(covers('K1, K104, K2'), [kLine(1), kLine(104, 'új'), kLine(2)].join('\n'), 'Lásd K104 és K2.'));
  assert.equal(result.changed, true);
  assert.equal(result.count, 3);
  assert.deepEqual(result.pairs, [[104, 2], [2, 3]]);
  assert.match(result.text, /- \*\*K2:\*\* HA új → kész\n- \*\*K3:\*\* HA eset 2 → kész/);
  assert.match(result.text, /Lásd K2 és K3\./);
  assert.match(result.text, /Lefedi: K1–K3/);
});

test('nem láncolódik: a régi K3 a saját új számát kapja, nem a régi K5-ét', () => {
  // Régi sorrend: K5, K3, K7 → K5→K1, K3→K2, K7→K3.
  const result = renumber(plan(covers('K3, K5, K7'), [kLine(5), kLine(3), kLine(7)].join('\n'), 'A K3 után a K5, aztán K7.'));
  assert.match(result.text, /A K2 után a K1, aztán K3\./);
  assert.match(result.text, /- \*\*K1:\*\* HA eset 5/);
  assert.match(result.text, /- \*\*K2:\*\* HA eset 3/);
});

test('a K12 nem illeszkedik K1-ként, és ami nem K-hivatkozás, az marad', () => {
  const lines = [kLine(12), kLine(1)].join('\n');
  const result = renumber(plan(covers('K1, K12'), lines, 'K12 és K1; KK1, AK12, K1x, a 6/18 és az 1.12 marad. K12-ben.'));
  assert.match(result.text, /- \*\*K1:\*\* HA eset 12/);
  assert.match(result.text, /- \*\*K2:\*\* HA eset 1 /);
  assert.match(result.text, /K1 és K2; KK1, AK12, K1x, a 6\/18 és az 1\.12 marad\. K1-ben\./);
  // A HTML-megjegyzésben lévő K1 sem változik.
  assert.match(result.text, /<!-- adf:acceptance — List acceptance criteria as K1, K2… -->/);
});

test('a tartományt halmazra bontja, leképezi, és rendezve tömöríti újra', () => {
  // Régi sorrend: K1, K2, K9, K3, K4 → K9→K3, K3→K4, K4→K5.
  const lines = [kLine(1), kLine(2), kLine(9), kLine(3), kLine(4)].join('\n');
  const result = renumber(plan(covers('K1-K3, K9'), lines, 'Tartomány: K2–K4. Másik: K3–K4.'));
  // A régi K1–K3 = {1,2,3} → {1,2,4}; a K9 → 3: együtt K1–K4.
  assert.match(result.text, /Lefedi: K1–K4\n/);
  // A régi K2–K4 = {2,3,4} → {2,4,5}.
  assert.match(result.text, /Tartomány: K2, K4, K5\./);
  // Két egymás utáni szám felsorolás marad, nem tartomány.
  assert.match(result.text, /Másik: K4, K5\./);
});

test('a részcím melletti K-tartományt a rész tényleges K-soraiból számolja újra', () => {
  const acceptance = `### Első (K1, K60)

${kLine(1)}
${kLine(60)}

### Mentés (K5–K7)

- HA a felhasználó elmenti az űrlapot,
  - **K5:** alapeset → mentve
  - **K6:** … ÉS üres a név → NEM ment
  - **K7:** … ÉS hosszú a név → NEM ment`;
  const result = renumber(plan(covers('K1, K5–K7, K60'), acceptance));
  assert.match(result.text, /### Első \(K1, K2\)/);
  assert.match(result.text, /### Mentés \(K3–K5\)/);
  assert.match(result.text, /  - \*\*K3:\*\* alapeset/);
  assert.deepEqual(result.uncovered, []);
});

test('a nem létező K-számot nem írja át, hanem jelzi', () => {
  const result = renumber(plan(covers('K2, K1, K90'), [kLine(2), kLine(1)].join('\n'), 'Lásd K90 és K3–K90.'));
  assert.match(result.text, /Lefedi: K1, K2, K90/);
  assert.match(result.text, /Lásd K90 és K3–K90\./);
  assert.deepEqual(result.missing, [
    { ref: 'K90', lines: [8, 16] },
    { ref: 'K3–K90', lines: [8] },
  ]);
});

test('a már rendezett fájlt nem írja újra, a programként futtatva sem', (t) => {
  const text = plan(covers('K1, K2'), [kLine(1), kLine(2)].join('\n'), 'Lásd K1, K2, K3–K90.');
  const result = renumber(text);
  assert.equal(result.changed, false);
  assert.equal(result.text, text);

  const dir = tempDir(t);
  writeFileSync(join(dir, 'plan.md'), text);
  const run = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /A K-sorok már sorban vannak \(2 sor\), a fájl nem változott/);
  assert.match(run.stdout, /Nem létező K-sorra mutat, ezért változatlanul hagytam: K3–K90/);
  assert.equal(readFileSync(join(dir, 'plan.md'), 'utf8'), text);
});

test('jelzi a K-sort, amelyet egyetlen lépés sem fed le', (t) => {
  const text = plan(covers('K1, K104'), [kLine(1), kLine(104), kLine(2)].join('\n'));
  assert.deepEqual(renumber(text).uncovered, [3]);

  const dir = tempDir(t);
  writeFileSync(join(dir, 'plan.md'), text);
  const run = spawnSync(process.execPath, [script, join(dir, 'plan.md')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /Új számot kapott 2 K-sor \(összesen 3\)/);
  assert.match(run.stdout, /K104→K2, K2→K3/);
  assert.match(run.stdout, /Egyetlen lépés sem fedi le: K3/);
  assert.match(readFileSync(join(dir, 'plan.md'), 'utf8'), /Lefedi: K1, K2\n/);
});

test('hibánál 1-es kóddal áll meg, és nem ír semmit', (t) => {
  const dir = tempDir(t);
  const check = (args: string[], message: RegExp) => {
    const run = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, message);
  };
  check([], /Használat/);
  check([join(dir, 'nincs')], /Nincs ilyen fájl/);

  writeFileSync(join(dir, 'plan.md'), '---\ntitle: x\n---\n\n## Lépések\n');
  check([dir], /Nincs „Kész, ha…” rész/);

  const duplicate = plan(covers('K1, K2'), [kLine(1), kLine(2), kLine(1, 'másik')].join('\n'));
  writeFileSync(join(dir, 'plan.md'), duplicate);
  check([dir], /Ismétlődő K-szám: K1 \(\d+\., \d+\. sor\)/);
  assert.equal(readFileSync(join(dir, 'plan.md'), 'utf8'), duplicate);
});

test('a kódblokkban lévő K-hivatkozáshoz nem nyúl', () => {
  const result = renumber(plan(covers('K2, K1'), [kLine(2), kLine(1)].join('\n'), '```\nK1 és K2\n```\nKint: K1.'));
  assert.match(result.text, /```\nK1 és K2\n```\nKint: K2\./);
});

// A jelölő csak a sor elején, kódblokkon kívül álló HTML-megjegyzés.
test('a „Kész, ha…” jelölőjének korábbi említése nem téveszti meg: a valódi rész K-sorait számozza', () => {
  const mentions = {
    'a név a mondatban': 'A rész jelölője az `adf:acceptance`, ezt keresi a szkript.',
    'a teljes jelölő a mondat közben': 'A rész jelölője a `<!-- adf:acceptance -->` megjegyzés.',
    'a jelölő kódblokkban': '```\n<!-- adf:acceptance — példa -->\n```',
    'a név egy másik megjegyzésben': '<!-- lásd az adf:acceptance részt -->',
  };
  for (const [name, mention] of Object.entries(mentions)) {
    const result = renumber(plan(covers('K2, K1'), [kLine(2), kLine(1)].join('\n'), mention));
    assert.equal(result.count, 2, name);
    assert.deepEqual(result.pairs, [[2, 1], [1, 2]], name);
    assert.match(result.text, /- \*\*K1:\*\* HA eset 2 → kész\n- \*\*K2:\*\* HA eset 1 → kész/, name);
    assert.ok(result.text.includes(mention), name);
  }
});

test('a kódblokkban álló „## ” sor nem zárja le a „Kész, ha…” részt: az utána jövő K-sorok is számot kapnak', () => {
  const block = '```\n## Példa cím\n```';
  const result = renumber(plan(covers('K5, K9, K3'), [kLine(5), block, kLine(9), kLine(3)].join('\n')));
  assert.equal(result.count, 3);
  assert.deepEqual(result.missing, []);
  assert.match(result.text, /- \*\*K1:\*\* HA eset 5 → kész\n```\n## Példa cím\n```\n- \*\*K2:\*\* HA eset 9 → kész\n- \*\*K3:\*\* HA eset 3 → kész/);
  assert.match(result.text, /Lefedi: K1–K3\n/);
});

// A felhasználó döntése (2026-12-28): az elemző azt látja, amit az olvasó a megjelenített tervben.
test('a több soros megjegyzésben álló „## ” sor és K-sor nem számít, az utána jövő K-sorok igen; a kódblokkban álló <!-- nem megjegyzés', () => {
  // A megjegyzésben a K5 megismétlődik: aki K-sornak veszi, ismétlődő számot lát.
  const comment = '<!--\n## Régi rész\n- **K5:** HA régi → régi\n```\n-->';
  const fence = '```\n<!--\n```';
  const result = renumber(plan(covers('K5, K9, K3'), [kLine(5), comment, kLine(9), fence, kLine(3)].join('\n')));
  assert.equal(result.count, 3);
  assert.deepEqual(result.pairs, [[5, 1], [9, 2]]);
  assert.ok(result.text.includes(['- **K1:** HA eset 5 → kész', comment, '- **K2:** HA eset 9 → kész', fence, kLine(3)].join('\n')), result.text);
  assert.match(result.text, /Lefedi: K1–K3\n/);
});

test('a megjegyzés utolsó sorában álló K-sor akkor sem számít, ha a lezárás után szöveg áll', () => {
  const comment = '<!-- régi:\n- **K9:** HA régi → régi --> Folytatás.';
  const result = renumber(plan(covers('K5, K3'), [kLine(5), comment, kLine(3)].join('\n')));
  assert.equal(result.count, 2);
  assert.deepEqual(result.pairs, [[5, 1], [3, 2]]);
  assert.ok(result.text.includes(['- **K1:** HA eset 5 → kész', comment, '- **K2:** HA eset 3 → kész'].join('\n')), result.text);
});

test('a megjegyzésben álló cím nem zárja le a részcím K-listáját', () => {
  for (const hidden of ['### Régi cím', '## Régi rész']) {
    const acceptance = `### Mentés (K5–K7)\n\n${kLine(5)}\n<!--\n${hidden}\n-->\n${kLine(6)}\n${kLine(7)}`;
    const result = renumber(plan(covers('K5–K7'), acceptance));
    assert.match(result.text, /### Mentés \(K1–K3\)/, hidden);
  }
});

test('a backtickben álló <!-- nem kezd megjegyzést: az utána jövő rész, K-sorok és hivatkozások is számot kapnak', () => {
  for (const code of ['`<!--`', '`` <!-- ``']) {
    const result = renumber(plan(covers('K5, K3'), [kLine(5, `a jel ${code}`), kLine(3)].join('\n'), `A megjegyzés jele: ${code}, lásd K3.`));
    assert.equal(result.count, 2, code);
    assert.deepEqual(result.pairs, [[5, 1], [3, 2]], code);
    assert.ok(result.text.includes(`A megjegyzés jele: ${code}, lásd K2.`), code);
    assert.match(result.text, /Lefedi: K1, K2\n/, code);
    // A valódi megjegyzéshez továbbra sem nyúl.
    assert.match(result.text, /<!-- adf:acceptance — List acceptance criteria as K1, K2… -->/, code);
  }
});

test('a tömörítés rendez, és csak három vagy több számból csinál tartományt', () => {
  assert.equal(compress([5, 1, 2, 3, 9, 10]), 'K1–K3, K5, K9, K10');
});

function tempDir(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'adf-renumber-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(dir, { recursive: true });
  return dir;
}
