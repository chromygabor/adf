import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { renumber } from '../skills/adf-plan-renumber/renumber.mjs';
import { renderView } from '../skills/adf-plan-review/view.mjs';
import { editableParts, planModel } from '../skills/shared/plan-k.mjs';

// A szabály: az elemző azt látja, amit az olvasó a megjelenített tervben. A HTML-megjegyzés tartalma kimarad,
// a backtickben és a kódblokkban álló <!-- viszont csak szöveg.
const skills = join(import.meta.dirname, '../skills');

function plan({ steps = '', acceptance = '', open = '' }) {
  return `---
title: Próba
---

## Lépések
<!-- adf:steps — Each step. -->

${steps}

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria as K1, K2… -->

${acceptance}

## Nyitott kérdések
<!-- adf:open-questions — Must be empty. -->
${open}`;
}

const step = (list: string) => `### 1. Lépés\n\n<!-- adf:covers --> Lefedi: ${list}\n`;
const kLine = (n: number, text = `eset ${n}`) => `- **K${n}:** HA ${text} → kész`;

function model(text: string) {
  const result = planModel(text);
  assert.ok(result);
  return result;
}
const itemsOf = (text: string) => model(text).parts.flatMap((p) => p.groups.flatMap((g) => g.items));
const numbersOf = (text: string) => itemsOf(text).map((k) => k.n);
const htmlOf = (text: string) => renderView(model(text), { source: 'plan.md', created: new Date() }).html;

// 1. hiba: a kódban álló <!-- csak szöveg.
const CODES = ['`<!--`', '`` <!-- ``', '`` ` <!-- ``', '`a` és `<!-- x`', '`<!-- x -->`', '\\<!--'];

test('számozó: a kódban álló <!-- után a K-sorok és a hivatkozások is számot kapnak', () => {
  for (const code of CODES) {
    const text = plan({ steps: `A jel ${code}, lásd K3.\n\n${step('K5, K3')}`, acceptance: [kLine(5, `a jel ${code}`), kLine(3)].join('\n') });
    const result = renumber(text);
    assert.deepEqual(result.pairs, [[5, 1], [3, 2]], code);
    assert.deepEqual(result.uncovered, [], code);
    assert.ok(result.text.includes(`A jel ${code}, lásd K2.`), code);
    assert.ok(result.text.includes(`- **K1:** HA a jel ${code} → kész\n- **K2:** HA eset 3 → kész`), code);
  }
});

test('K-nézet: a kódban álló <!-- megjelenik, és az utána álló K-sorok, lépések és kérdések számítanak', () => {
  for (const code of CODES) {
    const text = plan({
      steps: `A jel ${code}.\n\n${step('K1, K2')}`,
      acceptance: [kLine(1, `a jel ${code}`), kLine(2)].join('\n'),
      open: `\n- Marad a ${code}?\n- Kettő?\n`,
    });
    assert.deepEqual(numbersOf(text), [1, 2], code);
    assert.equal(itemsOf(text)[0]?.cond, `HA a jel ${code}`);
    assert.deepEqual(model(text).steps.map((s) => s.covers), [[1, 2]], code);
    assert.equal(model(text).openQuestions, 2, code);
  }
  assert.match(htmlOf(plan({ acceptance: kLine(1, 'a jel `<!--`') })), /a jel <code>&lt;!--<\/code>/);
});

test('a kód mellett álló valódi megjegyzés, és a páratlan backtick utáni is, megjegyzés marad', () => {
  // Páratlan backtick után a megjegyzésben nem állhat backtick, mert azzal párt alkotna.
  for (const [before, comment] of [
    ['`<!--`', '<!-- rejtett ` K3 -->'],
    ['`kód`', '<!-- rejtett ` K3 -->'],
    ['páratlan ` jel', '<!-- rejtett K3 -->'],
    ['`` páratlan ` jel', '<!-- rejtett K3 -->'],
    ['\\` jel', '<!-- rejtett K3 --> \\`'],
  ] as const) {
    const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5, `${before} ${comment} K3`), kLine(3)].join('\n') });
    const result = renumber(text);
    assert.ok(result.text.includes(`- **K1:** HA ${before} ${comment} K2 → kész`), before);
    assert.doesNotMatch(itemsOf(text)[0]?.cond ?? '', /rejtett/, before);
  }
});

test('a megjegyzésben álló páratlan backtick nem alkot párt a megjegyzés utáni kóddal', () => {
  for (const comment of ['<!-- régi ` jel -->', '<!-- régi\nrégi ` jel -->']) {
    const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5), `${comment} a \`kód\`, lásd K3`, kLine(3, 'a `kód`')].join('\n') });
    const result = renumber(text);
    assert.deepEqual(result.pairs, [[5, 1], [3, 2]], comment);
    assert.ok(result.text.includes(`${comment} a \`kód\`, lásd K2`), comment);
    assert.deepEqual(numbersOf(text), [5, 3], comment);
    assert.doesNotMatch(htmlOf(text), /régi/, comment);
  }
});

test('a kódblokkban álló <!-- csak szöveg, az utána álló K-sorok számítanak', () => {
  const blocks = [
    '```\n<!-- K3\n```',
    '~~~\n<!-- K3\n~~~',
    // A blokkot csak ugyanolyan jelű, legalább olyan hosszú, magában álló sor zárja le.
    '````\n```\n<!-- K3\n```\n````',
    '```\n~~~\n<!-- K3\n~~~\n```',
    '```\n```js\n<!-- K3\n```',
    '```js\n<!-- K3\n`````',
  ];
  for (const block of blocks) {
    const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5), block, kLine(3)].join('\n') });
    assert.ok(renumber(text).text.includes(`${block}\n- **K2:** HA eset 3`), block);
    assert.deepEqual(numbersOf(text), [5, 3], block);
  }
});

// A valódi, több soros megjegyzés.
test('a több soros megjegyzés K-sorai kimaradnak, az utána állók megmaradnak', () => {
  // A megjegyzésben a K5 ismétlődik, és van benne kódblokk-jel is.
  const comment = '<!--\n- **K5:** HA régi → régi\n```\n- **K9:** HA régi → régi\n-->';
  const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5), comment, kLine(3)].join('\n') });
  const result = renumber(text);
  assert.deepEqual(result.pairs, [[5, 1], [3, 2]]);
  assert.ok(result.text.includes(`- **K1:** HA eset 5 → kész\n${comment}\n- **K2:** HA eset 3 → kész`));
  assert.deepEqual(numbersOf(text), [5, 3]);
  assert.doesNotMatch(htmlOf(text), /régi/);
});

// 2. hiba: a megjegyzés utolsó sora, ha a --> után még szöveg jön.
test('a megjegyzés utolsó sorában álló K-sor nem számít, ha a --> után szöveg jön', () => {
  const comment = '<!-- régi:\n- **K9:** HA régi → régi --> Folytatás, lásd K3.';
  const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5), comment, kLine(3)].join('\n') });
  const result = renumber(text);
  assert.deepEqual(result.pairs, [[5, 1], [3, 2]]);
  assert.ok(result.text.includes(comment.replace('lásd K3', 'lásd K2')), 'a --> utáni hivatkozás látszik, tehát átíródik');
  assert.deepEqual(numbersOf(text), [5, 3]);
  assert.doesNotMatch(htmlOf(text), /régi/);
});

test('a megjegyzés utolsó sorában álló lépés, részcím és csoportcím nem számít, ha a --> után szöveg jön', () => {
  const text = plan({
    steps: `${step('K1, K2')}\n<!-- régi:\n### 9. Régi lépés --> Folytatás.\n`,
    acceptance: `### Rész\n\n- HA közös,\n<!-- régi:\n### Régi rész --> Folytatás.\n<!-- régi:\n- HA régi csoport --> Folytatás.\n  - **K1:** egy → kész\n  - **K2:** kettő → kész`,
  });
  assert.deepEqual(model(text).steps.map((s) => s.title), ['Lépés']);
  assert.deepEqual(model(text).parts.map((p) => [p.title, p.groups.map((g) => [g.head, g.items.length])]), [['Rész', [['HA közös', 2]]]]);
});

test('a megjegyzésben álló „Lefedi:” nem lefedés', () => {
  const text = plan({ steps: `${step('K1')}\n<!-- Lefedi: --> Lásd K2.\n`, acceptance: [kLine(1), kLine(2)].join('\n') });
  assert.deepEqual(renumber(text).uncovered, [2]);
  assert.deepEqual(model(text).steps.map((s) => s.covers), [[1]]);
});

test('a sorban a megjegyzés mellett álló, látható K-sor számít', () => {
  for (const line of ['<!-- új --> - **K5:** HA eset 5 → kész', '- <!-- új --> **K5:** HA eset 5 → kész', '<!-- régi\n--> - **K5:** HA eset 5 → kész']) {
    const text = plan({ steps: step('K5, K3'), acceptance: [line, kLine(3)].join('\n') });
    const result = renumber(text);
    assert.deepEqual(result.pairs, [[5, 1], [3, 2]], line);
    assert.ok(result.text.includes(line.replace('K5', 'K1')), line);
    assert.deepEqual(numbersOf(text), [5, 3], line);
  }
});

// 3. hiba: a részcímek K-listája.
test('számozó: a megjegyzésben álló cím nem zárja le a részcím K-listáját', () => {
  for (const hidden of ['<!--\n### Régi\n-->', '<!-- régi:\n### Régi --> Folytatás.']) {
    const acceptance = `### Mentés (K5–K7)\n\n${kLine(5)}\n${hidden}\n${kLine(6)}\n${kLine(7)}\n\n### Törlés (K9)\n\n${kLine(9)}`;
    const result = renumber(plan({ steps: step('K5–K9'), acceptance }));
    assert.match(result.text, /### Mentés \(K1–K3\)/, hidden);
    assert.match(result.text, /### Törlés \(K4\)/, hidden);
  }
});

test('számozó: a részcím K-listája a sorában álló megjegyzés mellett is frissül, a megjegyzés marad', () => {
  // A lista szándékosan hiányos: csak a rész valódi K-soraiból jöhet ki a K1–K3.
  for (const [before, after] of [
    ['### Mentés (K5) <!-- régi (K5) -->', '### Mentés (K1–K3) <!-- régi (K5) -->'],
    ['### Mentés <!-- régi (K5) --> (K5)', '### Mentés <!-- régi (K5) --> (K1–K3)'],
  ] as const) {
    const result = renumber(plan({ steps: step('K5–K7'), acceptance: [before, kLine(5), kLine(6), kLine(7)].join('\n') }));
    assert.ok(result.text.includes(`${after}\n`), before);
  }
  // A címsorban nyíló megjegyzésben álló lista nem a cím listája (egyszerűsítés: a Markdown címe egysoros, ott ez szöveg lenne).
  const hidden = '### Mentés <!-- régi (K5)\n-->';
  assert.ok(renumber(plan({ acceptance: [hidden, kLine(5)].join('\n') })).text.includes(hidden));
});

// 4. hiba: a sor közbeni megjegyzés.
test('K-nézet: a sor közbeni megjegyzés sehol nem jelenik meg, és a benne álló nyíl nem vág ketté K-sort', () => {
  const text = plan({
    steps: '### 1. Lépés <!-- rejtett -->\n\n<!-- adf:covers --> Lefedi: K1 <!-- rejtett K2 -->\n',
    acceptance:
      '### Rész <!-- rejtett -->\n\n- HA közös <!-- rejtett -->,\n  - **K1:** egy <!-- rejtett → rejtett --> → kész <!-- rejtett --> most <!-- rejtett -->\n  - **K2:** kettő → kész',
  });
  const result = model(text);
  assert.deepEqual(result.steps, [{ no: '1', title: 'Lépés', covers: [1] }]);
  assert.equal(result.parts[0]?.title, 'Rész');
  assert.equal(result.parts[0]?.groups[0]?.head?.trim(), 'HA közös');
  const [first] = itemsOf(text);
  assert.equal(first?.cond, 'egy');
  assert.match(first?.res ?? '', /^kész\s+most$/);
  assert.doesNotMatch(htmlOf(text), /rejtett/);
});

// A felhasználó döntése (2026-12-28): a lezáratlan megjegyzés szintaxishiba, nem tüntethet el csendben K-sort.
test('a lezáratlan megjegyzésnél mindkét szkript a sor számával megáll, és semmit nem ír', (t) => {
  for (const opening of ['<!-- nyitva', 'Szöveg <!-- nyitva', '<!-- zárt --> <!-- nyitva', '<!-- nyitva `-- >`\n<!-- újabb']) {
    const p = project(t);
    // A nyitott kérdések jelölője (és annak -->-ja) a megjegyzés előtt áll.
    const text = plan({ steps: step('K5, K3'), acceptance: [kLine(5), kLine(3)].join('\n'), open: `\n${opening}\n- Kérdés?\n` });
    const at = text.split('\n').findIndex((line) => line.includes('nyitva')) + 1;
    writeFileSync(p.file, text);
    for (const script of ['adf-plan-renumber/renumber.mjs', 'adf-plan-review/view.mjs', 'adf-plan-visualize/visualize.mjs']) {
      const run = p.run(script);
      assert.equal(run.status, 1, `${script}: ${opening}`);
      assert.match(run.stderr, new RegExp(`^Lezáratlan megjegyzés.*\\b${at}\\. sor`), `${script}: ${opening}`);
      assert.doesNotMatch(run.stderr, /\n\s+at /, 'nem veremkiírás');
    }
    assert.equal(readFileSync(p.file, 'utf8'), text);
    assert.equal(existsSync(join(p.root, 'docs/drafts/.views')), false);
  }
});

test('a kódban álló, lezáratlan <!-- nem hiba', (t) => {
  // A kód a terv utolsó -->-ja után áll, ezért a nyitott kérdések közé kerül; a visualize ezt megengedi.
  for (const open of ['\n- Marad a `<!--` jel?\n', '\n```\n<!--\n```\n']) {
    const p = project(t);
    writeFileSync(p.file, plan({ steps: step('K1'), acceptance: kLine(1), open }));
    const run = p.run('adf-plan-visualize/visualize.mjs');
    assert.equal(run.status, 0, run.stderr);
  }
});

type Part = { text: string; editable: boolean };

test('az editableParts a kódblokkot és a megjegyzést is null-nak jelöli, a backtickes szöveg szerkeszthető marad', () => {
  const lines = ['```', '<!--', '```', '<!-- a', 'b -->', 'x `<!-- K1` y', 'a <!-- b --> c', ''];
  const parts = editableParts(lines);
  assert.deepEqual(parts.slice(0, 5), [null, null, null, null, null]);
  assert.ok(parts[5]?.every((p: Part) => p.editable));
  assert.deepEqual(parts[6], [{ text: 'a ', editable: true }, { text: '<!-- b -->', editable: false }, { text: ' c', editable: true }]);
  // A szakaszok együtt mindig a teljes sort adják.
  for (const [i, p] of parts.entries()) if (p) assert.equal(p.map((s: Part) => s.text).join(''), lines[i]);
});

function project(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'adf-plan-k-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'docs/drafts/001');
  mkdirSync(dir, { recursive: true });
  const run = (script: string) => spawnSync(process.execPath, [join(skills, script), dir], { encoding: 'utf8' });
  return { root, file: join(dir, 'plan.md'), run };
}
