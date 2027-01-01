import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { test, type TestContext } from 'node:test';
import { run } from '../src/cli.ts';
import { inTerminal } from './terminal.ts';

const adfRoot = join(import.meta.dirname, '..');
const adfBin = join(adfRoot, 'bin/adf.ts');
const TEMPLATE = join(adfRoot, 'skills/adf-plan/plan-template.hu.md');

const DIR = 'docs/features/kereses';
const PLAN_FILE = `${DIR}/plan.md`;
const LOG_FILE = `${DIR}/approvals.jsonl`;

const USAGE = 'Használat: pnpm adf plan:approve [-m "megjegyzés"]';
const NO_TERMINAL =
  'A plan:approve rákérdez, mielőtt jóváhagy, ehhez terminál kell. A Claude Code-ból `!`-lel indítva nincs terminál. Futtasd egy külön terminálból: pnpm adf plan:approve';
const NOT_COMMITTED = 'A terv változott, és nincs commitolva. Előbb mentsd: pnpm adf plan:save';
const LOG_NOT_COMMITTED = `Az approvals.jsonl-nek nem commitolt változása van: ${LOG_FILE}. Ha hibás sort javítottál benne, commitold kézzel, különben vond vissza: jóváhagyást csak a jóváhagyó parancs írhat bele. Utána futtasd újra.`;
const NO_ACCEPTANCE = `A tervből hiányzik a Kész, ha… rész jelölője, ezért nem látszik, mit hagynál jóvá: ${PLAN_FILE}. Pótold a sablon alapján (${TEMPLATE}), mentsd (pnpm adf plan:save), és futtasd újra.`;
const NO_QUESTIONS = `A tervből hiányzik a Nyitott kérdések rész jelölője, ezért nem látszik, maradt-e kérdés: ${PLAN_FILE}. Pótold a sablon alapján (${TEMPLATE}), mentsd (pnpm adf plan:save), és futtasd újra.`;
const openQuestions = (n: number) => `A tervben még ${n} nyitott kérdés van, amíg nincsenek lezárva, nem hagyható jóvá: ${PLAN_FILE}`;
const badLine = (n: number, reason: string) => `Az approvals.jsonl ${n}. sora hibás: ${reason}. Javítsd kézzel, commitold, és futtasd újra.`;
const approved = (date: string) => `Ez a tervváltozat már jóvá van hagyva (${date}). Nem írtam semmit.`;

const ACCEPTANCE_MARKER = '<!-- adf:acceptance — List acceptance criteria. -->\n';
const QUESTIONS_MARKER = '<!-- adf:open-questions — Must be empty before approval. -->\n';

// Jóváhagyható mentett terv; a tesztek ebből rontanak el egy-egy dolgot.
const plan = ({ size = 'M', goal = 'Szöveg.', acceptance = '- **K1:** HA keresek → találat\n- **K2:** HA üres → NEM keres', open = '' } = {}) => `---
title: Keresés a jegyzetekben
size: ${size}
base: adf-development
---

## Cél és rögzített döntések
<!-- adf:goal — State the goal. -->

${goal}

## Lépések
<!-- adf:steps — Each step must fit in one conversation. -->

### 1. Kereső
<!-- adf:step -->

<!-- adf:covers --> Lefedi: K1, K2

## Kész, ha…
${ACCEPTANCE_MARKER}
${acceptance}

## Nyitott kérdések
${QUESTIONS_MARKER}${open}`;

// Kivesz egy részletet; ha nincs benne, a teszt maga a hibás.
function without(text: string, part: string): string {
  assert.ok(text.includes(part), `nincs a tervben: ${part}`);
  return text.replace(part, '');
}

// Az üzenet tördelése nem számít, a szövege szóról szóra igen.
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

// Ideiglenes git-repó: adf-development a kiinduló branch, a commitolt terv a feature/kereses branchen, azon állunk.
function setup(t: TestContext, text = plan()) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'adf-plan-approve-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const project = join(base, 'próba projekt');
  mkdirSync(project);
  // A git csak az ideiglenes repót érheti el: se a hívó GIT_ változói, se a gépi beállítások nem látszanak.
  const env: NodeJS.ProcessEnv = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const gitOrEmpty = (...args: string[]) => spawnSync('git', args, { cwd: project, env, encoding: 'utf8' }).stdout;

  const write = (file: string, content: string) => {
    mkdirSync(dirname(join(project, file)), { recursive: true });
    writeFileSync(join(project, file), content);
  };
  const commit = (file: string, content: string) => {
    write(file, content);
    git('add', '--', file);
    git('commit', '-q', '-m', `${file} próba`);
  };

  git('init', '-q', '-b', 'adf-development');
  git('config', 'user.name', 't');
  git('config', 'user.email', 't@example.invalid');
  git('commit', '-q', '--allow-empty', '-m', 'kezdet');
  git('switch', '-q', '-c', 'feature/kereses');
  commit(PLAN_FILE, text);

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
    write,
    commit,
    remove: (file: string) => rmSync(join(project, file)),
    read: (file: string) => readFileSync(join(project, file), 'utf8'),
    // Az index pontos tartalma, a blobok azonosítójával.
    index: () => git('ls-files', '-s') + git('diff', '--cached'),
    // Egy pre-commit hook az ideiglenes repóban.
    hook: (body: string) => {
      const hook = join(project, '.git/hooks/pre-commit');
      mkdirSync(dirname(hook), { recursive: true });
      writeFileSync(hook, `#!/bin/sh\n${body}\n`);
      chmodSync(hook, 0o755);
    },
    // A mostani plan.md ujjlenyomata.
    blob: () => git('hash-object', PLAN_FILE).trim(),
    // Terminál nélkül futtat: a bemenet és a kimenet is cső.
    adf: (args: string[], { cwd = project, input = '' } = {}) =>
      spawnSync(process.execPath, [adfBin, ...args], { cwd, env, encoding: 'utf8', input }),
  };
}

type Project = ReturnType<typeof setup>;

interface Expected {
  code: number;
  text: string;
}

// Terminál nélkül: pontosan ez a szöveg jelenik meg, ezzel a kóddal, és a repóban semmi nem változik.
// Mivel a terminál vizsgálata az utolsó, a terminál hiánya egyik korábbi hibát sem takarhatja el.
function stopsPiped(p: Project, args: string[], { code, text }: Expected, options: { cwd?: string; input?: string } = {}) {
  const before = p.state();
  const result = p.adf(['plan:approve', ...args], options);
  assert.equal(flat(result.stdout + result.stderr), flat(text));
  assert.equal(result.status, code);
  // A hiba a hibakimenetre megy, a siker a kimenetre.
  assert.equal(code === 0 ? result.stderr : result.stdout, '');
  assert.equal(p.state(), before);
}

// Ugyanez valódi terminálban is, ahol kérdezni is tudna: magától lép ki, kérdés nélkül.
async function stops(t: TestContext, p: Project, args: string[], expected: Expected, cwd = p.project) {
  stopsPiped(p, args, expected, { cwd });
  const before = p.state();
  const terminal = await inTerminal(t, { args: ['plan:approve', ...args], cwd, env: p.env, first: /\S/ });
  const code = await Promise.race([terminal.exit(), terminal.waitFor(/\(i\/n\)/).then(() => 'kérdezett')]);
  assert.equal(flat(terminal.output()), flat(expected.text));
  assert.equal(code, expected.code);
  assert.equal(p.state(), before);
}

const error = (text: string): Expected => ({ code: 1, text });

// Egy naplósor; a mezők felülírhatók, az undefined értékű kimarad.
const row = (fields: Record<string, unknown> = {}) =>
  JSON.stringify({ date: '2026-12-20', type: 'plan', blob: '1'.repeat(40), ...fields });
const log = (...rows: string[]) => rows.map((line) => `${line}\n`).join('');

test('plan-approve: a súgóban ott a plan:approve, alatta a -m "megjegyzés"', async () => {
  const { output } = await run(['--help'], '/');
  // A két sor között másik parancs nem állhat.
  assert.match(output ?? '', /\n {2}plan:approve\b(?:(?!\n {2}\S)[\s\S])*?\n {4}-m "megjegyzés"/);
});

// --- Argumentumok és az aktuális branch ---

test('plan-approve/K1: git-repón kívül hibával áll meg, és nem ír semmit', async (t) => {
  const p = setup(t);
  const outside = join(p.base, 'kint');
  mkdirSync(outside);
  const expected = error(`Ez a mappa nincs git-repóban: ${outside} Az adf-et a projekt mappájából indítsd.`);
  await stops(t, p, [], expected, outside);
  // A git-repó vizsgálata az argumentumoké előtt van.
  stopsPiped(p, ['kereses'], expected, { cwd: outside });
  assert.deepEqual(readdirSync(outside), []);
});

test('plan-approve/K2: kapcsoló nélküli szó: ismeretlen paraméter, nem kérdez, nem ír', async (t) => {
  const p = setup(t);
  await stops(t, p, ['kereses'], error(`Ismeretlen paraméter: kereses. ${USAGE}`));
  // A -m más írásmódja is ismeretlen.
  for (const arg of ['--message=szöveg', '-m=szöveg', '-mszöveg']) stopsPiped(p, [arg], error(`Ismeretlen paraméter: ${arg}. ${USAGE}`));
  // Az argumentumok vizsgálata a branché előtt van.
  p.git('switch', '-q', 'adf-development');
  stopsPiped(p, ['kereses'], error(`Ismeretlen paraméter: kereses. ${USAGE}`));
});

test('plan-approve/K3: a -m után több szó idézőjel nélkül: a második szó ismeretlen paraméter', async (t) => {
  await stops(t, setup(t), ['-m', 'két', 'szó'], error(`Ismeretlen paraméter: szó. ${USAGE}`));
});

test('plan-approve/K4: a -m után nincs semmi: hiányzik a megjegyzés', async (t) => {
  await stops(t, setup(t), ['-m'], error(`A -m után hiányzik a megjegyzés. ${USAGE}`));
});

test('plan-approve/K5: a -m értéke üres vagy csak szóköz: hiba', async (t) => {
  const p = setup(t);
  const expected = error('A megjegyzés üres. Írj bele szöveget, vagy hagyd el a -m kapcsolót.');
  await stops(t, p, ['-m', ''], expected);
  stopsPiped(p, ['-m', ' \t '], expected);
});

test('plan-approve/K6: a -m kétszer szerepel: hiba', async (t) => {
  await stops(t, setup(t), ['-m', 'egy', '-m', 'kettő'], error('A -m csak egyszer adható meg.'));
});

test('plan-approve: a -m értéke szó szerint a következő argumentum, kötőjellel kezdődve is', (t) => {
  const p = setup(t);
  // Az argumentum jó, ezért a parancs eljut az utolsó ellenőrzésig, a terminálig.
  for (const note of ['kevesebb előzmény', '-m', '--help']) stopsPiped(p, ['-m', note], error(NO_TERMINAL));
});

const noPlanOn = (branch: string) =>
  error(
    `Ezen a branchen nincs mentett terv: ${branch}. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra. Ha a terv még vázlat, előbb mentsd: pnpm adf plan:save`,
  );

test('plan-approve/K7: más branchen: nincs mentett terv, nem vált branchet', async (t) => {
  const p = setup(t);
  p.git('switch', '-q', 'adf-development');
  await stops(t, p, [], noPlanOn('adf-development'));
  assert.equal(p.git('branch', '--show-current').trim(), 'adf-development');
});

test('plan-approve/K8: feature/<név> branch a saját terve nélkül: ugyanaz a hiba, a másik terv mappája nem számít', async (t) => {
  const p = setup(t);
  // Ezen a branchen a docs/features/kereses/plan.md is megvan, de az egy másik branch terve.
  p.git('switch', '-q', '-c', 'feature/masik');
  await stops(t, p, [], noPlanOn('feature/masik'));
});

test('plan-approve/K9: detached HEAD: nem áll branchen, nem vált branchet', async (t) => {
  const p = setup(t);
  p.git('switch', '-q', '--detach');
  await stops(t, p, [], error('Nem állsz branchen. Válts a terv branchére (feature/<név> vagy fix/<név>), és futtasd újra.'));
  assert.equal(p.git('branch', '--show-current').trim(), '');
});

// --- A terv ellenőrzése ---

test('plan-approve/K17: hibás fejléc: ugyanaz a hiba, mint a plan:save-nél', async (t) => {
  const p = setup(t, plan().replace('size: M\n', 'size: M\nstatus: kész\n'));
  await stops(
    t,
    p,
    [],
    error('A mentett terv fejlécében csak title, size és base lehet, ezek nem: status. Javítsd kézzel, és futtasd újra.'),
  );
  const others = [plan().replace('---\n', ''), without(plan(), 'title: Keresés a jegyzetekben\n'), without(plan(), 'size: M\n'), plan({ size: 'XL' })];
  for (const text of others) {
    p.commit(PLAN_FILE, text);
    const save = p.adf(['plan:save']);
    assert.equal(save.status, 1, save.stdout);
    stopsPiped(p, [], error(save.stderr));
  }
});

test('plan-approve/K18: hiányzik a „Kész, ha…” jelölője: külön hiba, a jelölő említése nem pótolja', async (t) => {
  const p = setup(t, without(plan(), ACCEPTANCE_MARKER));
  await stops(t, p, [], error(NO_ACCEPTANCE));
  for (const goal of [
    'A rész jelölője az `adf:acceptance`.\n\n- **K7:** HA példa → példa',
    'A rész jelölője a `<!-- adf:acceptance -->`.\n\n- **K7:** HA példa → példa',
    '```\n<!-- adf:acceptance -->\n```\n\n- **K7:** HA példa → példa',
    '<!-- lásd az adf:acceptance részt -->\n\n- **K7:** HA példa → példa',
  ]) {
    p.commit(PLAN_FILE, without(plan({ goal }), ACCEPTANCE_MARKER));
    stopsPiped(p, [], error(NO_ACCEPTANCE));
  }
});

test('plan-approve/K19: a „Kész, ha…” részben nincs K-sor: nincs mit jóváhagyni', async (t) => {
  // Más részben álló K-sor nem számít.
  const p = setup(t, plan({ goal: '- **K1:** HA példa → példa', acceptance: 'Majd kitaláljuk.' }));
  await stops(t, p, [], error(`A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: ${PLAN_FILE}`));
});

test('plan-approve/K20: nyitott kérdés van: kiírja, hány, nem kérdez, nem ír', async (t) => {
  const p = setup(t, plan({ open: '\n- Mi legyen a gomb neve?\n  - részlet\n- Kell-e megerősítés?\n' }));
  await stops(t, p, [], error(openQuestions(2)));
  // A kódblokkban álló „## ” sor nem zárja le a részt.
  p.commit(PLAN_FILE, plan({ open: '\n- Egy?\n\n```\n## Példa\n```\n\n- Kettő?\n- Három?\n' }));
  stopsPiped(p, [], error(openQuestions(3)));
  // A jelölőben a <!-- után a szóköz elmaradhat.
  p.commit(PLAN_FILE, plan({ open: '\n- Egy?\n' }).replace(QUESTIONS_MARKER, '<!--adf:open-questions-->\n'));
  stopsPiped(p, [], error(openQuestions(1)));
  // Egyetlen, lista nélkül leírt kérdés is kérdés.
  p.commit(PLAN_FILE, plan({ open: '\nMi legyen a gomb neve?\n' }));
  stopsPiped(p, [], error(openQuestions(1)));
});

test('plan-approve/K21: a jelölő korábbi említése mellett is a valódi rész kérdéseit számolja', async (t) => {
  const open = '\n- Mi legyen a gomb neve?\n- Kell-e megerősítés?\n';
  // Az említés után három listaelem áll: aki innen számol, hármat kap.
  const list = '\n\n- egy\n- kettő\n- három';
  const p = setup(t, plan({ goal: `A kérdések jelölője az \`adf:open-questions\`.${list}`, open }));
  await stops(t, p, [], error(openQuestions(2)));
  for (const mention of [
    'A jelölő a `<!-- adf:open-questions -->`.',
    '```\n<!-- adf:open-questions -->\n```',
    '<!-- lásd az adf:open-questions részt -->',
  ]) {
    p.commit(PLAN_FILE, plan({ goal: mention + list, open }));
    stopsPiped(p, [], error(openQuestions(2)));
  }
});

test('plan-approve/K22: M méretnél hiányzik a „Nyitott kérdések” jelölője: hiba', async (t) => {
  const p = setup(t, without(plan({ open: '\n- Maradt kérdés?\n' }), QUESTIONS_MARKER));
  await stops(t, p, [], error(NO_QUESTIONS));
  // Az egész rész hiányzik: minden meglévő cím alatt van jelölő, de az engedmény csak az S méreté.
  for (const size of ['M', 'L']) {
    p.commit(PLAN_FILE, without(plan({ size }), `## Nyitott kérdések\n${QUESTIONS_MARKER}`));
    stopsPiped(p, [], error(NO_QUESTIONS));
  }
  // Az említés nem pótolja a jelölőt.
  for (const goal of ['A jelölő az `adf:open-questions`.', '<!-- lásd az adf:open-questions részt -->']) {
    p.commit(PLAN_FILE, without(plan({ goal }), QUESTIONS_MARKER));
    stopsPiped(p, [], error(NO_QUESTIONS));
  }
});

test('plan-approve/K23: S méretnél hiányzik a jelölő, és van jelölő nélküli „## ” cím: hiba', async (t) => {
  const p = setup(t, without(plan({ size: 'S', open: '\n- Maradt kérdés?\n' }), QUESTIONS_MARKER));
  await stops(t, p, [], error(NO_QUESTIONS));
  const noSection = without(plan({ size: 'S' }), `## Nyitott kérdések\n${QUESTIONS_MARKER}`);
  // A cím szövege nem számít, és a jelölőnek a cím alatti első nem üres sorban kell állnia.
  // Jelölő csak az a sor eleji HTML-megjegyzés, amely az adf: névvel kezdődik; az említése nem az (felhasználói döntés, 2026-12-28).
  for (const section of [
    '## Open questions\n\n- Any left?\n',
    '## Kérdések\n\n- Maradt kérdés?\n\n<!-- adf:goal -->\n',
    '## Vége\n',
    '## Kérdések\n`adf:open-questions`\n\n- Maradt kérdés?\n',
    '## Kérdések\nIde az adf:open-questions jelölő kell.\n\n- Maradt kérdés?\n',
    '## Kérdések\nIde a <!-- adf:open-questions --> jelölő kell.\n\n- Maradt kérdés?\n',
    '## Kérdések\n<!-- ide jönnek a kérdések -->\n\n- Maradt kérdés?\n',
    '## Kérdések\n<!-- lásd az adf:questions részt -->\n\n- Maradt kérdés?\n',
  ]) {
    p.commit(PLAN_FILE, `${noSection}\n${section}`);
    stopsPiped(p, [], error(NO_QUESTIONS));
  }
  // Nem csak az utolsó cím számít: itt egy középső alól hiányzik a jelölő, az utolsó alatt megvan.
  p.commit(PLAN_FILE, without(noSection, '<!-- adf:steps — Each step must fit in one conversation. -->\n'));
  stopsPiped(p, [], error(NO_QUESTIONS));
});

test('plan-approve/K25: a plan.md nincs commitolva: előbb menteni kell', async (t) => {
  const p = setup(t);
  // A napló is hibás és nem commitolt: a terv vizsgálata előbb jön.
  p.write(LOG_FILE, 'hibás\n');
  p.write(PLAN_FILE, plan({ goal: 'Más szöveg.' }));
  await stops(t, p, [], error(NOT_COMMITTED));
  // Előkészítve sincs commitolva.
  p.git('add', '--', PLAN_FILE);
  stopsPiped(p, [], error(NOT_COMMITTED));
  // A még sosem commitolt terv sincs.
  p.git('commit', '-q', '-m', 'terv');
  p.git('switch', '-q', '-c', 'feature/uj');
  p.write('docs/features/uj/plan.md', plan());
  stopsPiped(p, [], error(NOT_COMMITTED));
});

// A terv sorrendje: fejléc → „Kész, ha…” → „Nyitott kérdések” → commitolva van-e a plan.md.
test('plan-approve: a nem commitolt tervnél előbb a fejléc, a jelölők, a K-sorok és a nyitott kérdések hibája jön', (t) => {
  const p = setup(t);
  const open = '\n- Maradt kérdés?\n';
  const cases: [string, string][] = [
    [without(plan({ size: 'XL' }), ACCEPTANCE_MARKER), 'A size értéke S, M vagy L lehet, most: XL'],
    [without(plan({ open }), ACCEPTANCE_MARKER), NO_ACCEPTANCE],
    [plan({ acceptance: 'Majd kitaláljuk.', open }), `A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: ${PLAN_FILE}`],
    [without(plan({ open }), QUESTIONS_MARKER), NO_QUESTIONS],
    [plan({ open }), openQuestions(1)],
  ];
  for (const [text, message] of cases) {
    p.write(PLAN_FILE, text);
    stopsPiped(p, [], error(message));
  }
});

// --- A napló ellenőrzése ---

test('plan-approve/K26: az approvals.jsonl-nek nem commitolt változása van: hiba, a napló és az előzmény nem változik', async (t) => {
  const p = setup(t);
  // Egy beírt, a mostani tervre szóló sor nem számíthat jóváhagyásnak.
  const forged = row({ blob: p.blob() });
  p.write(LOG_FILE, log(forged));
  await stops(t, p, [], error(LOG_NOT_COMMITTED));

  p.commit(LOG_FILE, log(row()));
  p.write(LOG_FILE, log(row(), forged));
  stopsPiped(p, [], error(LOG_NOT_COMMITTED));
  p.git('add', '--', LOG_FILE);
  stopsPiped(p, [], error(LOG_NOT_COMMITTED));
  // A nem commitolt változás a hibás sornál is előbb jön.
  p.write(LOG_FILE, log(row(), 'hibás'));
  stopsPiped(p, [], error(LOG_NOT_COMMITTED));
  // A törlés is változás.
  p.git('reset', '-q', '--hard');
  p.remove(LOG_FILE);
  stopsPiped(p, [], error(LOG_NOT_COMMITTED));
});

// A hibás sor a második; utána a mostani tervre szóló érvényes sor áll, így aki a hibásat átugorja, jóváhagyottnak látja a tervet.
async function badSecondLine(t: TestContext, reason: string, lines: string[]) {
  const p = setup(t);
  const [first, ...others] = lines;
  p.commit(LOG_FILE, log(row(), first!, row({ blob: p.blob() })));
  await stops(t, p, [], error(badLine(2, reason)));
  for (const line of others) {
    p.commit(LOG_FILE, log(row(), line, row({ blob: p.blob() })));
    stopsPiped(p, [], error(badLine(2, reason)));
  }
  return p;
}

test('plan-approve/K27: a napló egyik sora nem JSON: a sor számával megáll, nem javít', async (t) => {
  const p = await badSecondLine(t, 'nem érvényes JSON', ['2026-12-16  plan  blob:3f9a2c1  első jóváhagyás', '{"date":"2026-12-20",']);
  // Érvényes JSON, de nem objektum: más az ok (felhasználói döntés, 2026-12-28).
  for (const line of ['[]', '5', 'null', '"plan"']) {
    p.commit(LOG_FILE, log(row(), line, row({ blob: p.blob() })));
    stopsPiped(p, [], error(badLine(2, 'nem JSON-objektum')));
  }
});

test('plan-approve/K28: egy plan sorból hiányzik a blob, vagy rossz: a sor számával megáll', async (t) => {
  await badSecondLine(t, 'a blob mező hiányzik vagy rossz', [
    row({ blob: undefined }),
    row({ blob: '3f9a2c1' }),
    row({ blob: '1'.repeat(41) }),
    row({ blob: 'z'.repeat(40) }),
    row({ blob: 5 }),
  ]);
});

test('plan-approve/K29: a date nem ÉÉÉÉ-HH-NN, vagy nincs ilyen nap: a sor számával megáll, a code sornál is', async (t) => {
  const reason = 'a date mező hiányzik vagy rossz';
  await badSecondLine(t, reason, [
    row({ date: '2026.12.20.' }),
    row({ date: undefined }),
    row({ date: '2026-12-20T10:00:00' }),
    row({ date: 20261220 }),
    row({ type: 'code', date: '20-12-2026' }),
    // Az alakja jó, de nincs ilyen nap (felhasználói döntés, 2026-12-28).
    row({ date: '2026-13-45' }),
    row({ date: '2026-02-30' }),
  ]);
});

test('plan-approve/K30: a type ismeretlen vagy hiányzik: a sor számával megáll', async (t) => {
  await badSecondLine(t, 'a type mező csak plan vagy code lehet', [row({ type: 'terv' }), row({ type: undefined }), row({ type: 'Plan' })]);
});

test('plan-approve/K31: üres sor a naplóban: a sor számával megáll', async (t) => {
  // A csak szóközökből álló sor is üres sor (felhasználói döntés, 2026-12-28).
  const p = await badSecondLine(t, 'üres sor', ['', '   ', ' \t']);
  // A napló végén is hibás; az utolsó sor sorvége maga nem üres sor (K33).
  p.commit(LOG_FILE, log(row(), row({ blob: p.blob() }), ''));
  stopsPiped(p, [], error(badLine(3, 'üres sor')));
});

test('plan-approve/K32: egy plan sorban a note nem szöveg: a sor számával megáll', async (t) => {
  await badSecondLine(t, 'a note mező csak szöveg lehet', [row({ note: 5 }), row({ note: null }), row({ note: ['x'] })]);
});

test('plan-approve/K33: az utolsó plan sor a mostani tervé: már jóvá van hagyva, 0-s kód, nem kérdez, nem ír', async (t) => {
  const p = setup(t);
  // Ismeretlen plusz mező nem hiba, és az utolsó sor dátuma számít.
  p.commit(LOG_FILE, log(row({ note: 'első' }), row({ date: '2026-12-26', blob: p.blob(), extra: { a: 1 } })));
  await stops(t, p, [], { code: 0, text: approved('2026-12-26') });
  // A záró sorvég hiánya nem hiba.
  p.commit(LOG_FILE, log(row(), row({ date: '2026-12-27', blob: p.blob() })).trimEnd());
  stopsPiped(p, [], { code: 0, text: approved('2026-12-27') });
  // Ha a mostani változat csak egy régebbi sorban szerepel, nincs jóváhagyva: a parancs továbbmegy a terminálig.
  p.commit(LOG_FILE, log(row({ blob: p.blob() }), row()));
  stopsPiped(p, [], error(NO_TERMINAL));
});

test('plan-approve/K34: rebase után, változatlan tervvel a jóváhagyás érvényes marad', async (t) => {
  const p = setup(t);
  p.commit(LOG_FILE, log(row({ date: '2026-12-26', blob: p.blob() })));
  const before = p.git('rev-parse', 'HEAD', 'HEAD~1');
  p.git('switch', '-q', 'adf-development');
  p.commit('masik.txt', 'közben\n');
  p.git('switch', '-q', 'feature/kereses');
  p.git('rebase', '-q', 'adf-development');
  const after = p.git('rev-parse', 'HEAD', 'HEAD~1').split('\n');
  for (const sha of before.trim().split('\n')) assert.ok(!after.includes(sha), 'a rebase nem írta át a commitokat');
  await stops(t, p, [], { code: 0, text: approved('2026-12-26') });
});

test('plan-approve/K35: a plan sor utáni code sor nem írja felül a tervjóváhagyást', async (t) => {
  const p = setup(t);
  const code = JSON.stringify({ date: '2026-12-28', type: 'code', commit: '2'.repeat(40) });
  p.commit(LOG_FILE, log(row({ date: '2026-12-26', blob: p.blob() }), code));
  await stops(t, p, [], { code: 0, text: approved('2026-12-26') });
});

// --- A terminál ---

test('plan-approve/K36: a bemenet nem terminál, a kimenet az: hiba, nem ír semmit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const terminal = await inTerminal(t, { args: ['plan:approve'], cwd: p.project, env: p.env, first: /\S/, redirect: { inputFrom: '/dev/null' } });
  assert.equal(await terminal.exit(), 1);
  assert.equal(flat(terminal.output()), NO_TERMINAL);
  assert.equal(p.state(), before);
});

test('plan-approve/K37: a kimenet nem terminál, a bemenet az: ugyanaz a hiba, nem kérdez, nem ír semmit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const out = join(p.base, 'kimenet.txt');
  const terminal = await inTerminal(t, { args: ['plan:approve'], cwd: p.project, env: p.env, first: /\S/, redirect: { outputTo: out } });
  assert.equal(await terminal.exit(), 1);
  // A hiba a hibakimeneten látszik; a fájlba se a terv, se a kérdés nem kerül.
  assert.equal(flat(terminal.output()), NO_TERMINAL);
  assert.equal(readFileSync(out, 'utf8'), '');
  assert.equal(p.state(), before);
});

test('plan-approve/K38: se a bemenet, se a kimenet nem terminál: ugyanaz a hiba, a becsövezett „i” sem hagy jóvá', (t) => {
  stopsPiped(setup(t), [], error(NO_TERMINAL), { input: 'i\n' });
});

// --- Megmutatás és kérdés ---

const QUESTION = 'Így jóváhagyod? (i/n)';
const CANCELLED = 'Kiléptél, nem hagytad jóvá.';
const NOT_APPROVED = 'Nem hagytad jóvá, semmi nem változott.';
const COMMIT_FAILED = 'Nem hagytam jóvá: a commit nem sikerült. Minden visszaállt.';
const APPROVED = `Jóváhagyva: ${PLAN_FILE}`;
const NO_PREVIOUS = 'Az előző jóváhagyott változat nincs meg a gitben, a különbség nem mutatható. Nézd át az egész tervet.';

// Az ál-terminál \r\n sorvéget ad, a readline és a git pedig vezérlő kódokat is ír.
const plain = (text: string) => text.replace(/\r\n/g, '\n').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
// A nem üres sorok: a behúzás számít, az üres sorok és a sorvégi szóközök nem.
const linesOf = (text: string) => plain(text).split('\n').map((line) => line.trimEnd()).filter(Boolean);

type Terminal = Awaited<ReturnType<typeof inTerminal>>;

// Valódi terminálban indítja, és megvárja a kérdést.
const ask = (t: TestContext, p: Project, args: string[] = [], { cwd = p.project, env = {} }: { cwd?: string; env?: NodeJS.ProcessEnv } = {}) =>
  inTerminal(t, { args: ['plan:approve', ...args], cwd, env: { ...p.env, ...env }, first: /Így jóváhagyod\? \(i\/n\)/ });

// Beírja a választ, és megvárja a kilépést; ha közben újra kérdez, vagy nem lép ki, a teszt elbukik.
async function answer(run: Terminal, keys: string) {
  const asked = plain(run.output()).split(QUESTION).length - 1;
  run.type(keys);
  const again = run.waitFor(new RegExp(`(?:Így jóváhagyod\\?[\\s\\S]*){${asked + 1}}`)).then(() => 'újra kérdezett');
  const code = await Promise.race([run.exit(), again]);
  const output = plain(run.output());
  // Az utolsó kérdés utáni szöveg, a beírt válasszal együtt.
  return { code, output, after: flat(output.slice(output.lastIndexOf(QUESTION) + QUESTION.length)) };
}

// Igennel válaszol, és a jóváhagyásnak sikerülnie kell.
async function approve(t: TestContext, p: Project, args: string[] = [], options: Parameters<typeof ask>[3] = {}, done = APPROVED) {
  const { code, output, after } = await answer(await ask(t, p, args, options), 'i\n');
  assert.equal(code, 0, output);
  assert.ok(after.endsWith(done), output);
}

// A kérdésig pontosan a cím, a méret és a „Kész, ha…” rész jelenik meg, a rész közvetlenül a kérdés előtt.
// A rész szó szerint, az üres sorokkal együtt; csak ott nem számítanak az üres sorok, ahol megjegyzés maradt ki (commented).
function assertShown(run: Terminal, section: string, { size = 'M', commented = false } = {}) {
  if (!commented) {
    const output = plain(run.output());
    const shown = output.slice(0, output.lastIndexOf(QUESTION)).trimEnd();
    assert.equal(shown.slice(-section.length - 1), `\n${section}`);
  }
  const lines = linesOf(run.output());
  const expected = [...linesOf(section), QUESTION];
  assert.deepEqual(lines.slice(-expected.length), expected);
  const head = lines.slice(0, -expected.length).join('\n');
  assert.match(head, /Keresés a jegyzetekben/);
  assert.match(head, new RegExp(`(?<!\\p{L})${size}(?!\\p{L})`, 'u'));
  // Se a terv más része, se hiba, se jelölő.
  assert.doesNotMatch(head, /<!--|-->|adf:|Szöveg\.|\*\*K\d|Lépések|Kereső|Nyitott|hiba|előző/i);
}

// A kérdésig semmi nem változik; Ctrl+C-vel lép ki.
async function showsAndQuits(t: TestContext, p: Project, section: string, options?: Parameters<typeof assertShown>[2]) {
  const before = p.state();
  const run = await ask(t, p);
  assertShown(run, section, options);
  assert.equal(p.state(), before);
  assert.equal((await answer(run, '\x03')).code, 130);
  assert.equal(p.state(), before);
}

const SECTION = `### Keresés (K1–K3)

- HA a felhasználó keres,
  - **K1:** alapeset → találat
  - **K2:** … ÉS üres a mező → NEM keres

### Törlés (K3)

Egy mondat K-szám nélkül.

- **K3:** HA töröl → eltűnik`;

test('plan-approve/K10: kiírja a címet, a méretet és a teljes „Kész, ha…” részt a megjegyzések nélkül, és kérdez; a válaszig nem ír', async (t) => {
  await showsAndQuits(t, setup(t, plan({ acceptance: SECTION })), SECTION);
  // A megjegyzés kimarad, a körülötte álló szöveg nem; a több soros jelölő folytatása is megjegyzés.
  const commented = SECTION.replace('→ találat', '→ találat <!-- rejtett -->')
    .replace('Egy mondat', 'Egy mon<!-- rejtett -->dat')
    .replace('### Törlés', '<!-- rejtett\nrejtett **K9:** sor\n-->\n### Törlés');
  const text = plan({ acceptance: commented, size: 'L' }).replace(ACCEPTANCE_MARKER, '<!-- adf:acceptance — List\nacceptance criteria. -->\n');
  await showsAndQuits(t, setup(t, text), SECTION, { size: 'L', commented: true });
});

test('plan-approve/K11: a „Kész, ha…” részben álló kódblokk is szó szerint megjelenik, az üres sorokkal és a behúzással', async (t) => {
  // A kódblokkban a megjegyzés is a szöveg része.
  const acceptance = `${SECTION}\n\n\`\`\`json\n{\n  "nev": "érték", <!-- a kódban ez is látszik -->\n\n\n    "mas": 1\n}\n<!-- ez is -->\n\`\`\`\n\n~~~\n  behúzott sor\n~~~\n\nUtána.`;
  await showsAndQuits(t, setup(t, plan({ acceptance })), acceptance);
  // A hosszabb jelű blokkot a benne álló rövidebb jel nem zárja le: a megjegyzés itt is a kód része.
  const nested = `${SECTION}\n\n\`\`\`\`\n\`\`\`\n<!-- a kódban ez is látszik -->\n\`\`\`\n## Példa cím\n\`\`\`\`\n\nUtána.`;
  await showsAndQuits(t, setup(t, plan({ acceptance: nested })), nested);
});

test('plan-approve/K12: a kódblokkban álló „## ” sor nem zárja le a részt: az utána jövő K-sorok is megjelennek', async (t) => {
  const acceptance = SECTION.replace('### Törlés', '```\n## Példa cím\n- példa\n```\n\n- **K4:** HA más → más\n\n### Törlés');
  await showsAndQuits(t, setup(t, plan({ acceptance })), acceptance);
});

test('plan-approve/K13: a jelölő korábbi említése mellett is a valódi rész jelenik meg, a korábbi szöveg nem', async (t) => {
  for (const mention of [
    'A rész jelölője az `adf:acceptance`.',
    'A rész jelölője a `<!-- adf:acceptance -->`.',
    '```\n<!-- adf:acceptance -->\n```',
    '<!-- lásd az adf:acceptance részt -->',
  ]) {
    await showsAndQuits(t, setup(t, plan({ goal: `${mention}\n\n- **K7:** HA példa → példa`, acceptance: SECTION })), SECTION);
  }
});

test('plan-approve/K14: a commitolt, de üres napló olyan, mintha nem lenne: hiba nélkül kérdez', async (t) => {
  const p = setup(t, plan({ acceptance: SECTION }));
  p.commit(LOG_FILE, '');
  await showsAndQuits(t, p, SECTION);
});

// A „Kész, ha…” rész előtti és utáni nem üres sorok; a rész pontosan egyszer jelenik meg.
function aroundSection(run: Terminal) {
  const lines = linesOf(run.output());
  const section = linesOf(SECTION);
  const starts = lines.flatMap((_, i) => (section.every((line, k) => lines[i + k] === line) ? [i] : []));
  assert.equal(starts.length, 1, lines.join('\n'));
  return { head: lines.slice(0, starts[0]), rest: lines.slice(starts[0]! + section.length) };
}

test('plan-approve/K15: korábbi jóváhagyás után változott a terv: a kérdés előtt az előző dátuma és a különbség, lapozó nélkül', async (t) => {
  const p = setup(t, plan({ goal: 'Első cél.', acceptance: SECTION }));
  const first = p.blob();
  p.commit(PLAN_FILE, plan({ goal: 'Második cél.', acceptance: SECTION }));
  const second = p.blob();
  // Az utolsó plan sor számít, a code sor nem.
  const code = JSON.stringify({ date: '2026-12-24', type: 'code', commit: '2'.repeat(40) });
  p.commit(LOG_FILE, log(row({ date: '2026-12-20', blob: first }), row({ date: '2026-12-22', blob: second }), code));
  // Két commit is jön utána: a különbség a jóváhagyott változathoz képest kell, nem az előző commithoz.
  p.commit(PLAN_FILE, plan({ goal: 'Köztes cél.', acceptance: SECTION }));
  p.commit(PLAN_FILE, plan({ goal: 'Harmadik cél.', acceptance: SECTION }));

  const before = p.state();
  const paged = join(p.base, 'lapozo.txt');
  const pager = `tee -a ${paged}`;
  const run = await ask(t, p, [], { env: { GIT_PAGER: pager, PAGER: pager } });
  // A sorrend: „Kész, ha…”, az előző jóváhagyás dátuma, a különbség, a kérdés (felhasználói döntés, 2026-12-28).
  const { head, rest } = aroundSection(run);
  const output = [...head, ...rest].join('\n');
  const diff = linesOf(p.git('diff', second, p.blob()));
  const hunk = [...diff.slice(diff.findIndex((line) => line.startsWith('@@'))), QUESTION];
  assert.ok(hunk.includes('-Második cél.') && hunk.includes('+Harmadik cél.'));
  assert.deepEqual(rest.slice(-hunk.length), hunk);
  assert.match(rest.slice(0, -hunk.length).join('\n'), /2026-12-22/);
  assert.doesNotMatch(head.join('\n'), /2026-12-22|cél\./);
  assert.doesNotMatch(output, /2026-12-20|2026-12-24|Első cél|Köztes cél/);
  assert.ok(!flat(output).includes(NO_PREVIOUS), output);
  assert.equal(existsSync(paged), false, 'lapozó indult');
  assert.equal(p.state(), before);
  assert.equal((await answer(run, '\x03')).code, 130);
});

test('plan-approve/K16: az előző jóváhagyott változat nincs meg a gitben: kiírja, és utána kérdez', async (t) => {
  const p = setup(t, plan({ acceptance: SECTION }));
  p.commit(LOG_FILE, log(row()));
  const before = p.state();
  const run = await ask(t, p);
  // Az üzenet a „Kész, ha…” rész után, közvetlenül a kérdés előtt áll (felhasználói döntés, 2026-12-28).
  const { head, rest } = aroundSection(run);
  const output = flat(plain(run.output()));
  assert.ok(flat(rest.join('\n')).endsWith(`${NO_PREVIOUS} ${QUESTION}`), output);
  assert.ok(!flat(head.join('\n')).includes(NO_PREVIOUS), output);
  // A git saját hibája nem jelenik meg.
  assert.doesNotMatch(output, /fatal|bad object/);
  assert.equal(p.state(), before);
  assert.equal((await answer(run, '\x03')).code, 130);
});

test('plan-approve/K24: S méretnél nincs „Nyitott kérdések” jelölő, de minden „## ” cím alatt van jelölő: eljut a kérdésig', async (t) => {
  const small = (goal?: string) => without(plan({ size: 'S', goal, acceptance: SECTION }), `## Nyitott kérdések\n${QUESTIONS_MARKER}`);
  const cases = {
    'a jelölő közvetlenül a cím alatt': small(),
    'a cím és a jelölő között üres sor': small().replace('## Lépések\n', '## Lépések\n\n').replace('## Kész, ha…\n', '## Kész, ha…\n  \n\n'),
    'kódblokkban álló „## ” sor nem cím': small('```\n## Példa cím\nszöveg\n```'),
    'megjegyzésben álló „## ” sor nem cím': small('<!--\n## Régi cím\nszöveg\n-->'),
  };
  for (const [name, text] of Object.entries(cases)) {
    await t.test(name, (t) => showsAndQuits(t, setup(t, text), SECTION, { size: 'S' }));
  }
});

// --- A megjegyzések (felhasználói döntés, 2026-12-28) ---
// A közös elemző azt látja, amit az olvasó a megjelenített tervben: a megjegyzés tartalmát nem, a kódban álló <!-- jelet igen.

test('plan-approve: a megjegyzésben álló „## ” sor, K-sor és kérdés nem számít, a megjegyzés utáni kérdés igen', (t) => {
  const hidden = '<!--\n## Régi rész\n- **K9:** HA régi → régi\n- Régi kérdés?\n```\n-->';
  const p = setup(t, plan({ acceptance: hidden }));
  stopsPiped(p, [], error(`A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: ${PLAN_FILE}`));
  p.commit(PLAN_FILE, plan({ acceptance: `${hidden}\n- **K1:** HA egy → egy`, open: `\n${hidden}\n` }));
  stopsPiped(p, [], error(NO_TERMINAL));
  p.commit(PLAN_FILE, plan({ open: `\n- Egy?\n${hidden}\n- Kettő?\n` }));
  stopsPiped(p, [], error(openQuestions(2)));
  // A kódblokkban álló <!-- nem kezd megjegyzést.
  p.commit(PLAN_FILE, plan({ goal: '```\n<!--\n```', open: '\n- Egy?\n\n```\n<!--\n```\n\n- Kettő?\n' }));
  stopsPiped(p, [], error(openQuestions(2)));
});

test('plan-approve: a megjegyzés utolsó sorában álló K-sor akkor sem számít, ha a lezárás után szöveg áll', (t) => {
  const p = setup(t, plan({ acceptance: '<!-- régi:\n- **K1:** HA régi → régi --> Majd kitaláljuk.' }));
  stopsPiped(p, [], error(`A tervben nincs egyetlen K-sor sem, nincs mit jóváhagyni: ${PLAN_FILE}`));
});

test('plan-approve: a backtickben álló <!-- nem kezd megjegyzést: az utána jövő jelölők, K-sorok és kérdések számítanak', (t) => {
  const p = setup(t, plan({ goal: 'A megjegyzés jele a `<!--`.' }));
  stopsPiped(p, [], error(NO_TERMINAL));
  p.commit(PLAN_FILE, plan({ open: '\n- Maradjon a `<!--` jel?\n- Vagy a `` <!-- ``?\n- Három?\n' }));
  stopsPiped(p, [], error(openQuestions(3)));
  // Egy pár nélküli backtick nem kód: utána a megjegyzés megjegyzés.
  p.commit(PLAN_FILE, plan({ open: '\n- Egy ` jel?\n<!--\n- Rejtett ` kérdés?\n-->\n- Kettő?\n' }));
  stopsPiped(p, [], error(openQuestions(2)));
});

// A közös elemző a lezáratlan megjegyzést szintaxishibának veszi (felhasználói döntés, 2026-12-28): különben K-sorok tűnnének el.
test('plan-approve: lezáratlan megjegyzésnél a sor számával, a fájllal és a teendővel megáll, nem kérdez, nem ír semmit', async (t) => {
  const text = plan({ open: '\n<!-- nyitva\n- Kérdés?\n' });
  const at = text.split('\n').findIndex((line) => line.includes('nyitva')) + 1;
  const message = `Lezáratlan megjegyzés: a „<!--” után nincs „-->” (${at}. sor). Fájl: ${PLAN_FILE} Pótold, mentsd (pnpm adf plan:save), és futtasd újra.`;
  // A teljes kimenetet hasonlítja, így veremkiírás sem lehet mellette.
  await stops(t, setup(t, text), [], error(message));
});

test('plan-approve: a megmutatott részből a megjegyzés a „## ” sorával együtt kimarad, a backtickben álló <!-- megjelenik', async (t) => {
  const shown = '- **K1:** HA a sor `<!-- adf:goal -->` → jelölő\n- **K2:** HA csak `<!--` áll ott → hiba\n- **K3:** HA egy ` jel → más';
  const acceptance = shown
    .replace('→ hiba', '→ hiba <!-- rejtett -->')
    .replace('jel → más', 'jel<!-- rejtett --> → más')
    .replace('- **K3', '<!--\n## Rejtett cím\n- **K9:** HA rejtett → rejtett\n-->\n- **K3');
  await showsAndQuits(t, setup(t, plan({ acceptance })), shown, { commented: true });
});

// --- A válasz ---

test('plan-approve/K39: „n” válaszra nem hagy jóvá, 0-s kód, nem készül sor és commit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const { code, after } = await answer(await ask(t, p), 'n\n');
  assert.equal(after, `n ${NOT_APPROVED}`);
  assert.equal(code, 0);
  assert.equal(p.state(), before);
});

test('plan-approve/K40: Ctrl+C a kérdésnél: 130-as kód, nem készül sor és commit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const { code, after } = await answer(await ask(t, p), '\x03');
  // A terminál a ^C-t is kiírhatja.
  assert.equal(after.replace(/^\^C\s*/, ''), CANCELLED);
  assert.equal(code, 130);
  assert.equal(p.state(), before);
});

// Felhasználói döntés, 2026-12-28.
test('plan-approve: Ctrl+D (a bemenet vége) a kérdésnél: mint a Ctrl+C, 130-as kód, nem készül sor és commit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const { code, after } = await answer(await ask(t, p), '\x04');
  // A terminál a ^D-t is kiírhatja.
  assert.equal(after.replace(/^\^D\s*/, ''), CANCELLED);
  assert.equal(code, 130);
  assert.equal(p.state(), before);
});

test('plan-approve/K41: se „i”, se „n” válaszra újra kérdez, és nem ír semmit', async (t) => {
  const p = setup(t);
  const before = p.state();
  const run = await ask(t, p);
  let asked = 1;
  for (const reply of ['', 'talán', 'igen', 'nem']) {
    run.type(`${reply}\n`);
    asked++;
    await run.waitFor(new RegExp(`(?:Így jóváhagyod\\?[\\s\\S]*){${asked}}`));
    assert.equal(p.state(), before, reply);
  }
  assert.equal((await answer(run, 'n\n')).code, 0);
  assert.equal(p.state(), before);
});

// A kérdés közben változik valami, a válasz „i”: a hibával megáll, és a változáson kívül semmi nem történik.
async function changedMeanwhile(t: TestContext, p: Project, change: () => void, message: string) {
  const run = await ask(t, p);
  change();
  const before = p.state();
  const { code, after } = await answer(run, 'i\n');
  assert.equal(after, `i ${message}`);
  assert.equal(code, 1);
  assert.equal(p.state(), before);
}

test('plan-approve/K42: a plan.md a kérdés közben megváltozik: nem hagyja jóvá', async (t) => {
  const message = 'A terv közben megváltozott, nem hagytam jóvá. Futtasd újra.';
  const changed = plan({ goal: 'Más szöveg.' });
  const changes: Record<string, (p: Project) => void> = {
    'nem commitolt változás': (p) => p.write(PLAN_FILE, changed),
    // Ilyenkor a git status tiszta: csak a tartalom árulja el.
    'commitolt változás': (p) => p.commit(PLAN_FILE, changed),
    'törölt terv': (p) => p.remove(PLAN_FILE),
  };
  for (const [name, change] of Object.entries(changes)) {
    await t.test(name, async (t) => {
      const p = setup(t);
      await changedMeanwhile(t, p, () => change(p), message);
    });
  }
});

test('plan-approve/K43: az approvals.jsonl a kérdés közben megváltozik: nem hagyja jóvá', async (t) => {
  const message = 'Az approvals.jsonl közben megváltozott, nem hagytam jóvá. Futtasd újra.';
  const changes: Record<string, (p: Project) => void> = {
    'nem commitolt új sor': (p) => p.write(LOG_FILE, log(row(), row({ note: 'idegen' }))),
    'commitolt új sor': (p) => p.commit(LOG_FILE, log(row(), row({ note: 'idegen' }))),
    'törölt napló': (p) => p.remove(LOG_FILE),
    // A fájl tartalma ugyanaz, de a napló nem tiszta: az idegen sor a commitba kerülhetne.
    'csak előkészített új sor': (p) => {
      p.write(LOG_FILE, log(row(), row({ note: 'idegen' })));
      p.git('add', '--', LOG_FILE);
      p.write(LOG_FILE, log(row()));
    },
  };
  for (const [name, change] of Object.entries(changes)) {
    await t.test(name, async (t) => {
      const p = setup(t);
      p.commit(LOG_FILE, log(row()));
      await changedMeanwhile(t, p, () => change(p), message);
    });
  }
  await t.test('most létrejött napló', async (t) => {
    const p = setup(t);
    await changedMeanwhile(t, p, () => p.write(LOG_FILE, log(row())), message);
  });
});

test('plan-approve/K44: a kérdés közben másik branchre váltanak: nem hagyja jóvá, és nem vált vissza', async (t) => {
  const message = 'Közben másik branchre váltottál, nem hagytam jóvá. Válts vissza a terv branchére, és futtasd újra.';
  const switches = {
    // Itt a terv sincs meg: a branch vizsgálata előbb jön, mint a tervé.
    'a terv nélküli branchre': ['adf-development'],
    // Ugyanaz a commit és ugyanaz a terv: csak a branch neve más.
    'ugyanarról a commitról induló branchre': ['-c', 'feature/masik'],
    'branch nélküli állapotba': ['--detach'],
  };
  for (const [name, args] of Object.entries(switches)) {
    await t.test(name, async (t) => {
      const p = setup(t);
      await changedMeanwhile(t, p, () => p.git('switch', '-q', ...args), message);
    });
  }
});

// --- Írás és commit ---

// Az utolsó naplósor, visszaolvasva.
const lastRow = (p: Project, file = LOG_FILE) => JSON.parse(p.read(file).trimEnd().split('\n').at(-1)!) as Record<string, unknown>;

// Egyetlen új commit készült, csak a naplóval.
function assertCommitted(p: Project, before: string, { name = 'kereses', file = LOG_FILE } = {}) {
  assert.equal(p.git('rev-parse', 'HEAD~1').trim(), before);
  assert.equal(p.git('log', '-1', '--format=%B').trim(), `${name}: terv jóváhagyva`);
  assert.equal(p.git('show', '--format=', '--name-only', 'HEAD').trim(), file);
  assert.equal(p.git('show', `HEAD:${file}`), p.read(file));
  assert.equal(p.git('status', '--porcelain', '--', file), '');
}

const head = (p: Project) => p.git('rev-parse', 'HEAD').trim();

test('plan-approve/K45: „i” válaszra egyetlen naplósor és commit készül, megjegyzés nélkül', async (t) => {
  const p = setup(t);
  const before = head(p);
  // Olyan időzóna, ahol a helyi dátum most biztosan más, mint az UTC szerinti.
  const timeZone = new Date().getUTCHours() < 12 ? 'Etc/GMT+12' : 'Etc/GMT-14';
  const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date());
  const days = [today()];
  await approve(t, p, [], { env: { TZ: timeZone } });
  days.push(today());

  const text = p.read(LOG_FILE);
  assert.match(text, /^[^\n]+\n$/);
  const { date, ...others } = JSON.parse(text) as Record<string, unknown>;
  assert.ok(days.includes(date as string), `${date}, várt: ${days}`);
  assert.deepEqual(others, { type: 'plan', blob: p.blob() });
  assertCommitted(p, before);
  assert.equal(p.git('status', '--porcelain'), '');
  // A jóváhagyást a parancs maga is érvényesnek látja.
  stopsPiped(p, [], { code: 0, text: approved(date as string) });
});

test('plan-approve/K46: a megjegyzés szó szerint a note mezőbe kerül', async (t) => {
  for (const note of ['kevesebb előzmény', '  -m "szóközökkel"  ']) {
    const p = setup(t);
    const before = head(p);
    await approve(t, p, ['-m', note]);
    assert.equal(lastRow(p).note, note);
    assert.equal(lastRow(p).blob, p.blob());
    assertCommitted(p, before);
  }
});

test('plan-approve/K47: idézőjel és sortörés a megjegyzésben: akkor is egyetlen érvényes JSON-sor', async (t) => {
  const p = setup(t);
  const note = 'K4: "5" helyett \\ \'10\'\nmásodik sor\n{"type":"plan"}';
  const before = head(p);
  await approve(t, p, ['-m', note]);
  assertCommitted(p, before);
  assert.match(p.read(LOG_FILE), /^[^\n]+\n$/);
  assert.equal(lastRow(p).note, note);
});

// Szabálytalan szóközök és plusz mező: aki a régi sorokat újraírja, megváltoztatja őket.
const OLD_ROWS = `{ "type": "plan",  "date": "2026-12-20", "blob": "${'1'.repeat(40)}", "extra": 1 }\n{"date":"2026-12-21","type":"code","commit":"x"}\n`;

test('plan-approve/K48: az új sor a napló végére kerül, a régiek nem változnak; almappából indítva is', async (t) => {
  const p = setup(t);
  p.commit(LOG_FILE, OLD_ROWS);
  const before = head(p);
  await approve(t, p, ['-m', 'új'], { cwd: join(p.project, 'docs') });
  const text = p.read(LOG_FILE);
  assert.ok(text.startsWith(OLD_ROWS), text);
  assert.match(text.slice(OLD_ROWS.length), /^[^\n]+\n$/);
  assert.equal(lastRow(p).note, 'új');
  assertCommitted(p, before);
});

test('plan-approve/K49: a napló végéről hiányzik a sorvég: az új sor külön sorba kerül', async (t) => {
  const p = setup(t);
  p.commit(LOG_FILE, OLD_ROWS.trimEnd());
  const before = head(p);
  await approve(t, p);
  assertCommitted(p, before);
  const text = p.read(LOG_FILE);
  assert.ok(text.startsWith(OLD_ROWS), text);
  assert.match(text.slice(OLD_ROWS.length), /^[^\n]+\n$/);
  assert.equal(lastRow(p).blob, p.blob());
});

test('plan-approve: üres naplóba írva az új sor az első, előtte nincs üres sor', async (t) => {
  const p = setup(t);
  p.commit(LOG_FILE, '');
  await approve(t, p);
  assert.match(p.read(LOG_FILE), /^[^\n]+\n$/);
  assert.equal(lastRow(p).blob, p.blob());
});

// Más fájlok változásai, a terv mappájában is: előkészített, félig előkészített, csak módosított és új.
function otherChanges(p: Project) {
  p.commit('masik.txt', 'régi\n');
  p.commit('modositott.txt', 'régi\n');
  p.write('masik.txt', 'előkészített\n');
  p.write(`${DIR}/progress.md`, 'előkészített\n');
  p.git('add', '--', 'masik.txt', `${DIR}/progress.md`);
  p.write('masik.txt', 'később módosított\n');
  p.write('modositott.txt', 'módosított\n');
  p.write(`${DIR}/uj.md`, 'új\n');
}

test('plan-approve/K50: más előkészített fájl nem kerül a commitba, és előkészítve marad', async (t) => {
  const p = setup(t);
  otherChanges(p);
  const before = head(p);
  const changes = () => [p.git('diff', '--cached'), p.git('diff'), p.git('status', '--porcelain', '--untracked-files=all')].join('\n');
  const changesBefore = changes();
  await approve(t, p);
  assertCommitted(p, before);
  assert.equal(changes(), changesBefore);
});

test('plan-approve/K51: a commitot egy hook megállítja: a napló és az index az eredeti, új sor nem marad', async (t) => {
  // Naplóval (sorvég nélkül, hogy a pótolt sorvég is látszana) és napló nélkül.
  for (const old of [OLD_ROWS.trimEnd(), undefined]) {
    const p = setup(t);
    if (old !== undefined) p.commit(LOG_FILE, old);
    otherChanges(p);
    p.hook('echo "hook: a commit tilos" >&2\nexit 1');
    const before = p.state() + p.index();
    const { code, output, after } = await answer(await ask(t, p), 'i\n');
    assert.ok(after.endsWith(COMMIT_FAILED), output);
    assert.ok(!output.includes(APPROVED), output);
    assert.equal(code, 1);
    assert.equal(p.state() + p.index(), before);
    assert.equal(existsSync(join(p.project, LOG_FILE)), old !== undefined);
  }
});

test('plan-approve: Ctrl+C a commit-hook alatt: az adf nem áll le félúton, minden visszaáll', async (t) => {
  const p = setup(t);
  otherChanges(p);
  p.hook('echo "hook fut"\nsleep 30');
  const before = p.state() + p.index();
  const run = await ask(t, p);
  run.type('i\n');
  await run.waitFor(/hook fut/);
  const { code, output, after } = await answer(run, '\x03');
  assert.ok(after.endsWith(COMMIT_FAILED), output);
  assert.ok(!output.includes(CANCELLED), output);
  assert.equal(code, 1);
  assert.equal(p.state() + p.index(), before);
});

test('plan-approve/K52: a commit után az index sem állítható vissza: a visszatöltő parancsot adja, a napló visszaáll', async (t) => {
  const p = setup(t);
  p.commit(LOG_FILE, OLD_ROWS);
  otherChanges(p);
  const gitDir = join(p.project, '.git');
  // A hook írásvédetté teszi a .git mappát: a git index.lock fájlja ottmarad, ezért az index nem írható.
  p.hook(`chmod a-w '${gitDir}'\nexit 1`);
  const before = p.state() + p.index();
  const headBefore = head(p);
  try {
    const { code, output, after } = await answer(await ask(t, p), 'i\n');
    const match =
      /Nem hagytam jóvá: a commit nem sikerült, és az indexet sem tudtam visszaállítani \((.+)\)\. A napló visszaállt\. Az index így tölthető vissza: git read-tree ([0-9a-f]{40})$/.exec(after);
    assert.ok(match, output);
    assert.match(match[1]!, /index\.lock/);
    assert.ok(!output.includes('Minden visszaállt.'), output);
    assert.equal(code, 1);
    assert.equal(p.read(LOG_FILE), OLD_ROWS);
    assert.equal(head(p), headBefore);

    // A kiírt parancs tényleg az eredeti indexet tölti vissza.
    chmodSync(gitDir, 0o755);
    for (const file of readdirSync(gitDir)) if (file.endsWith('.lock')) rmSync(join(gitDir, file));
    p.git('read-tree', match[2]!);
    assert.equal(p.state() + p.index(), before);
  } finally {
    chmodSync(gitDir, 0o755);
  }
});

// Felhasználói döntés, 2026-12-28.
test('plan-approve: a naplót nem lehet megírni: az útvonallal és az okkal megáll, nem készül commit, semmi nem változik', async (t) => {
  // Meglévő naplóval és napló nélkül.
  for (const old of [OLD_ROWS.trimEnd(), undefined]) {
    const p = setup(t);
    if (old !== undefined) p.commit(LOG_FILE, old);
    otherChanges(p);
    const dir = join(p.project, DIR);
    const before = p.state() + p.index();
    if (old !== undefined) chmodSync(join(p.project, LOG_FILE), 0o444);
    chmodSync(dir, 0o555);
    try {
      const { code, output } = await answer(await ask(t, p), 'i\n');
      const after = output.slice(output.lastIndexOf(QUESTION) + QUESTION.length).trim();
      // Az ok szövege nincs megkötve, de nem üres és egysoros; más (veremkiírás) nem jelenik meg.
      const [, reason] = /^i\s+Nem tudtam megírni:\s+docs\/features\/kereses\/approvals\.jsonl\s+\((\S[^\n]*)\)\.\s+Nincs jóváhagyva\.$/.exec(after) ?? [];
      assert.ok(reason, output);
      assert.equal(code, 1);
      assert.equal(p.state() + p.index(), before);
    } finally {
      chmodSync(dir, 0o755);
    }
  }
});

test('plan-approve/K53: fix/<név> branchen a docs/fixes/<név>/ naplójába ír, a docs/features/ nem jön létre', async (t) => {
  const p = setup(t);
  p.git('switch', '-q', '-c', 'fix/gomb', 'adf-development');
  p.commit('docs/fixes/gomb/plan.md', plan());
  const before = head(p);
  await approve(t, p, [], {}, 'Jóváhagyva: docs/fixes/gomb/plan.md');
  const file = 'docs/fixes/gomb/approvals.jsonl';
  assert.equal(lastRow(p, file).blob, p.git('hash-object', 'docs/fixes/gomb/plan.md').trim());
  assertCommitted(p, before, { name: 'gomb', file });
  assert.equal(existsSync(join(p.project, 'docs/features')), false);
});

// --- Teljes út ---

test('plan-approve/K73: jóváhagyás, módosítás, plan:save, újbóli jóváhagyás megjegyzéssel: két plan sor, az első nem változik', async (t) => {
  const p = setup(t);
  await approve(t, p);
  const first = p.read(LOG_FILE);
  const firstBlob = p.blob();
  assert.equal(lastRow(p).blob, firstBlob);

  p.write(PLAN_FILE, plan({ goal: 'Módosított szöveg.' }));
  const saved = p.adf(['plan:save']);
  assert.equal(saved.status, 0, saved.stdout + saved.stderr);
  assert.ok(flat(saved.stdout).endsWith(`Mentve a feature/kereses branchre: ${DIR}/`), saved.stdout);
  assert.equal(p.git('show', '--format=', '--name-only', 'HEAD').trim(), PLAN_FILE);
  assert.equal(p.read(LOG_FILE), first, 'a mentés a naplóhoz nem nyúl');

  const before = head(p);
  await approve(t, p, ['-m', 'más szöveg']);
  assertCommitted(p, before);
  const text = p.read(LOG_FILE);
  assert.ok(text.startsWith(first), text);
  const rows = text.trimEnd().split('\n').map((line) => JSON.parse(line) as Record<string, unknown>);
  assert.deepEqual(rows.map(({ type, blob, note }) => ({ type, blob, note })), [
    { type: 'plan', blob: firstBlob, note: undefined },
    { type: 'plan', blob: p.blob(), note: 'más szöveg' },
  ]);
  assert.notEqual(p.blob(), firstBlob);
  assert.equal(p.git('status', '--porcelain'), '');
});
