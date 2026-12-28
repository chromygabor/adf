import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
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
import { inTerminal as terminal } from './terminal.ts';

const adfRoot = join(import.meta.dirname, '..');
const adfBin = join(adfRoot, 'bin/adf.ts');
const STORED = '11111111-2222-4333-8444-555555555555\n';

// A két parancs csak a skillben és a távoli név végében tér el, ezért minden teszt mindkettőre lefut.
const COMMANDS = [
  { command: 'plan:review', skill: 'adf-plan-review', suffix: 'review' },
  { command: 'plan:visualize', skill: 'adf-plan-visualize', suffix: 'visualize' },
];

// Feljegyzi, mivel és honnan hívták; a FAKE_WRITE fájlt módosítja.
const FAKE_CLAUDE = `#!${process.execPath}
const { writeFileSync } = require('node:fs');
const { FAKE_LOG, FAKE_WRITE, FAKE_EXIT } = process.env;
writeFileSync(FAKE_LOG, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));
if (FAKE_WRITE) writeFileSync(FAKE_WRITE, 'az ál-claude írta\\n');
process.exit(Number(FAKE_EXIT ?? 0));
`;

function setup(t: TestContext, command: string) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'adf-test-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const project = join(base, 'próba projekt');
  const bin = join(base, 'bin');
  const log = join(base, 'claude.json');

  mkdirSync(join(project, '.claude/skills'), { recursive: true });
  for (const skill of ['adf-plan', 'adf-plan-review', 'adf-plan-renumber', 'adf-plan-visualize']) {
    symlinkSync(join(adfRoot, 'skills', skill), join(project, '.claude/skills', skill));
  }
  mkdirSync(bin);
  writeFileSync(join(bin, 'claude'), FAKE_CLAUDE);
  chmodSync(join(bin, 'claude'), 0o755);

  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, encoding: 'utf8' });
  const commit = (message: string) =>
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', message);
  git('init', '-q', '-b', 'master');
  commit('kezdet');
  const gitState = () =>
    git('for-each-ref') + git('worktree', 'list', '--porcelain') + git('symbolic-ref', 'HEAD') + git('diff', '--cached');
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_LOG: log };
  const inProject = (...parts: string[]) => join(project, ...parts);

  return {
    base,
    project,
    git,
    inProject,
    claudeCall: () =>
      existsSync(log) ? (JSON.parse(readFileSync(log, 'utf8')) as { args: string[]; cwd: string }) : undefined,
    // Minden futás után ellenőrzi, hogy nem lett új branch, worktree vagy commit, és nincs commitra előkészített fájl.
    adf: (args: string[], options: { cwd?: string; env?: Record<string, string> } = {}) => {
      const before = gitState();
      const result = spawnSync(process.execPath, [adfBin, command, ...args], {
        cwd: options.cwd ?? project,
        env: { ...env, ...options.env },
        encoding: 'utf8',
      });
      assert.equal(gitState(), before);
      return result;
    },
    inTerminal: () => terminal(t, { args: [command], cwd: project, env, first: /Írd be a számát/ }),
    writeDraft: (id: string, content = 'terv', modified?: Date) => {
      const plan = inProject('docs/drafts', id, 'plan.md');
      mkdirSync(inProject('docs/drafts', id), { recursive: true });
      writeFileSync(plan, content);
      if (modified) utimesSync(plan, modified, modified);
    },
    // Mentett terv, ahogy a plan:save hagyja: a saját branchén, a végleges helyén, commitolva.
    savePlan: (type: 'feature' | 'fix', name: string, title = 'Mentett terv') => {
      const dir = `docs/${type === 'feature' ? 'features' : 'fixes'}/${name}`;
      git('switch', '-q', '-c', `${type}/${name}`);
      mkdirSync(inProject(dir), { recursive: true });
      writeFileSync(inProject(dir, 'plan.md'), `---\ntitle: ${title}\n---\n`);
      git('add', dir);
      commit(`${name}: terv`);
      return { dir, stored: inProject('.git/adf/sessions', `${type}-${name}`) };
    },
  };
}

// A napló a beszélgetés előtt: még nincs, commitolva van, vagy előkészített.
const LOG_STATES: { name: string; before: (p: ReturnType<typeof setup>, file: string) => void }[] = [
  { name: 'új napló', before: () => {} },
  {
    name: 'a commitolt napló módosult',
    before: (p, file) => {
      writeFileSync(p.inProject(file), 'régi napló\n');
      p.git('add', file);
      p.git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'napló');
    },
  },
  {
    name: 'előkészített napló',
    before: (p, file) => {
      writeFileSync(p.inProject(file), 'régi napló\n');
      p.git('add', file);
    },
  },
];

for (const { command, skill, suffix } of COMMANDS) {
  test(`${command} vázlattal: a claude a projekt gyökeréből, a skill üzenetével indul, és a .session nem változik`, (t) => {
    const p = setup(t, command);
    p.writeDraft('003');
    const session = p.inProject('docs/drafts/003/.session');
    const sub = p.inProject('apps/web');
    mkdirSync(sub, { recursive: true });

    const run = () => {
      // A claude kilépési kódja nem számít, mint a plan:start-nál sem.
      const result = p.adf(['003'], { cwd: sub, env: { FAKE_EXIT: '3' } });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /docs\/drafts\/003\/plan\.md/);
      assert.deepEqual(p.claudeCall(), {
        args: [`/${skill} docs/drafts/003`, '--remote-control', `próba projekt/drafts/003/${suffix}`, '--add-dir', adfRoot],
        cwd: p.project,
      });
    };
    run();
    assert.deepEqual(readdirSync(p.inProject('docs/drafts/003')), ['plan.md'], 'azonosító sem keletkezik');
    writeFileSync(session, STORED);
    run();
    assert.equal(readFileSync(session, 'utf8'), STORED);
    assert.equal(readFileSync(p.inProject('docs/drafts/003/plan.md'), 'utf8'), 'terv');
  });

  test(`${command} mentett tervvel: a branch terve jön, a vázlat előtt, és a tárolt azonosító nem változik`, (t) => {
    const p = setup(t, command);
    const { dir, stored } = p.savePlan('fix', 'hibas-datum');
    p.writeDraft('hibas-datum');

    const result = p.adf(['hibas-datum']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(p.claudeCall()?.args, [
      `/${skill} ${dir}`,
      '--remote-control',
      `próba projekt/fix/hibas-datum/${suffix}`,
      '--add-dir',
      adfRoot,
    ]);
    assert.doesNotMatch(result.stdout, /nincs commitolva/);
    assert.ok(!existsSync(p.inProject('.git/adf')), 'azonosító sem keletkezik');

    mkdirSync(join(stored, '..'), { recursive: true });
    writeFileSync(stored, STORED);
    const changed = p.adf(['hibas-datum'], { env: { FAKE_WRITE: `${dir}/plan.md` } });
    assert.equal(changed.status, 0, changed.stderr);
    assert.match(changed.stdout, /A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save\n?$/);
    assert.equal(readFileSync(stored, 'utf8'), STORED);
  });

  // Az ál-claude a beszélgetés közben a FAKE_WRITE fájlt írja át.
  test(`plan-approve/K61: ${command}: csak a napló változott: a plan:save-et nem ajánlja`, async (t) => {
    for (const { name, before } of LOG_STATES) {
      await t.test(name, (t) => {
        const p = setup(t, command);
        const { dir } = p.savePlan('feature', 'kereses');
        const file = `${dir}/approvals.jsonl`;
        before(p, file);
        const result = p.adf(['kereses'], { env: { FAKE_WRITE: file } });
        assert.equal(result.status, 0, result.stderr);
        assert.notEqual(p.git('status', '--porcelain', '--', file), '', 'a napló tényleg változott');
        assert.match(result.stdout, /Új beszélgetés indul/);
        assert.doesNotMatch(result.stdout + result.stderr, /nincs commitolva|plan:save/);
      });
    }
  });

  test(`plan-approve: ${command}: a napló mellett a plan.md vagy más fájl is változott: a plan:save-et ajánlja`, (t) => {
    for (const changed of ['plan.md', 'research.md']) {
      const p = setup(t, command);
      const { dir } = p.savePlan('feature', 'kereses');
      writeFileSync(p.inProject(dir, 'approvals.jsonl'), 'új napló\n');
      const result = p.adf(['kereses'], { env: { FAKE_WRITE: `${dir}/${changed}` } });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /A terv változott, és nincs commitolva. A commitja: pnpm adf plan:save\n?$/, changed);
    }
  });

  test(`${command} név nélkül, terminálon: a mentett terv és a vázlatok listája, „Új terv” nélkül`, async (t) => {
    const p = setup(t, command);
    p.savePlan('feature', 'kereses', 'Jegyzetkeresés');
    p.writeDraft('001', '---\ntitle: Régebbi terv\n---\n', new Date('2026-01-01T10:00:00'));
    writeFileSync(p.inProject('docs/drafts/001/.session'), STORED);

    const run = await p.inTerminal();
    assert.match(
      run.output(),
      /1\. mentett terv: Jegyzetkeresés \(feature\/kereses\)\r?\n\s+2\. 001  Régebbi terv  \(2026-01-01 10:00\)\r?\n/,
    );
    assert.doesNotMatch(run.output(), /Új terv|--resume/);
    run.type('3\n');
    await run.waitFor(/Nincs ilyen lehetőség: „3”/);
    run.type('2\n');
    assert.equal(await run.exit(), 0);
    assert.equal(p.claudeCall()?.args[0], `/${skill} docs/drafts/001`);

    const saved = await p.inTerminal();
    saved.type('1\n');
    assert.equal(await saved.exit(), 0);
    assert.equal(p.claudeCall()?.args[0], `/${skill} docs/features/kereses`);
  });

  test(`${command}: Ctrl+C a listánál kilép, a claude nem indul`, async (t) => {
    const p = setup(t, command);
    p.writeDraft('001');
    const run = await p.inTerminal();
    run.type('\x03');
    assert.equal(await run.exit(), 130);
    assert.match(run.output(), /Kiléptél/);
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command} név nélkül: terv nélkül és terminál nélkül is hibával áll meg`, (t) => {
    const p = setup(t, command);
    const empty = p.adf([]);
    assert.equal(empty.status, 1);
    assert.match(empty.stderr, /Nincs .*terv.*pnpm adf plan:start/);
    assert.ok(!existsSync(p.inProject('docs')));

    p.writeDraft('004');
    const listed = p.adf([]);
    assert.equal(listed.status, 1);
    assert.match(listed.stderr, /a bemenet nem terminál/);
    assert.ok(listed.stderr.includes(`pnpm adf ${command} <vázlat`), listed.stderr);
    assert.match(listed.stderr, /A vázlatok: 004/);
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command}: nem létező tervnél és hiányzó plan.md-nél hibával áll meg, és nem hoz létre semmit`, (t) => {
    const p = setup(t, command);
    const missing = p.adf(['nincs']);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /Nincs ilyen vázlat vagy mentett terv: nincs/);
    assert.ok(!existsSync(p.inProject('docs')));

    mkdirSync(p.inProject('docs/drafts/ures'), { recursive: true });
    const noPlan = p.adf(['ures']);
    assert.equal(noPlan.status, 1);
    assert.match(noPlan.stderr, /nincs terv: docs\/drafts\/ures\/plan\.md/);
    assert.deepEqual(readdirSync(p.inProject('docs/drafts/ures')), [], 'a mappát nem törli, és nem ír bele');
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command}: más branch mentett tervénél a váltás parancsát írja ki, és nem vált`, (t) => {
    const p = setup(t, command);
    p.savePlan('feature', 'kereses');
    p.git('switch', '-q', 'master');
    const result = p.adf(['kereses']);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(`git switch feature/kereses\n  pnpm adf ${command} kereses`), result.stderr);
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command}: hibás névnél, két névnél és kapcsolónál hibával áll meg`, (t) => {
    const p = setup(t, command);
    p.writeDraft('001');
    for (const args of [['kérés'], ['../x'], [''], ['001', '002'], ['001', '--resume'], ['--resume']]) {
      const result = p.adf(args);
      assert.equal(result.status, 1, JSON.stringify(args));
      assert.ok(result.stderr.includes(`Például: pnpm adf ${command} 003`), result.stderr);
    }
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command}: git-repón kívül és hiányzó skill-linknél hibával áll meg`, (t) => {
    const p = setup(t, command);
    p.writeDraft('001');
    const outside = join(p.base, 'kint');
    mkdirSync(outside);
    const noRepo = p.adf(['001'], { cwd: outside });
    assert.equal(noRepo.status, 1);
    assert.match(noRepo.stderr, /nincs git-repóban/);

    unlinkSync(p.inProject('.claude/skills', skill));
    const noSkill = p.adf(['001']);
    assert.equal(noSkill.status, 1);
    assert.ok(noSkill.stderr.includes(`.claude/skills/${skill}/SKILL.md`), noSkill.stderr);
    assert.equal(p.claudeCall(), undefined);
  });

  test(`${command}: hiányzó claude-nál hibát ad, és a tárolt azonosító megmarad`, (t) => {
    const p = setup(t, command);
    p.writeDraft('001');
    const session = p.inProject('docs/drafts/001/.session');
    writeFileSync(session, STORED);
    const bin = join(p.base, 'csak-git');
    mkdirSync(bin);
    symlinkSync(process.execPath, join(bin, 'node'));
    symlinkSync(execFileSync('which', ['git'], { encoding: 'utf8' }).trim(), join(bin, 'git'));

    const result = p.adf(['001'], { env: { PATH: bin } });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Nem található a claude parancs/);
    assert.equal(readFileSync(session, 'utf8'), STORED);
  });
}

test('a súgóban mindkét parancs szerepel', () => {
  const help = execFileSync(process.execPath, [adfBin, '--help'], { encoding: 'utf8' });
  for (const { command } of COMMANDS) assert.match(help, new RegExp(`\\n {2}${command} \\[vázlat vagy név\\]`));
});
