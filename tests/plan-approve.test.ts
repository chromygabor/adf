import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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
