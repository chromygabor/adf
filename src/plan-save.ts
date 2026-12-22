import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { Result } from './cli.ts';
import { askYesNo, DRAFTS_DIR, listDrafts, pickDraft, readHeader, SESSION_FILE } from './drafts.ts';
import { messages } from './messages.ts';
import { NAMING_FIELDS, type Naming, proposeNaming, writeNaming } from './naming.ts';
import {
  currentBranch,
  git,
  gitRoot,
  hasChanges,
  NAME,
  otherBranchesNamed,
  type PlanType,
  removeEmptyDirs,
  type SavedPlan,
  savedPlanOfBranch,
  sessionFileFor,
  TYPE_DIRS,
} from './saved-plan.ts';

// A vázlat fejlécében csak ezek lehetnek; a base-t a plan:save írja a mentés pillanatában.
const DRAFT_FIELDS = ['title', 'type', 'name', 'size'];
// A mentett terv fejlécében csak ezek lehetnek: a típus és a név az útvonalból jön.
const SAVED_FIELDS = ['title', 'size', 'base'];
const TYPES: string[] = ['feature', 'fix'] satisfies PlanType[];
const SIZES = ['S', 'M', 'L'];
const TEMPLATE = 'skills/adf-plan/plan-template.hu.md';
// A Ctrl+C-vel megszakított parancs szokásos kilépési kódja.
const INTERRUPTED = 130;

// Ami a mentés előtt kiderül, az ellenőrzés: 1-es kóddal kilép, és semmi nem változik.
export async function planSave(args: string[], cwd: string, adfRoot: string): Promise<Result> {
  const projectRoot = gitRoot(cwd);
  if (!projectRoot) return { exitCode: 1, error: messages.notGitRepo(cwd) };
  if (args.length > 1) return { exitCode: 1, error: messages.saveTooManyArgs };
  const [arg] = args;
  // Csak az aktuális branch mentett terve számít; az előbb jön, mint az azonos nevű vázlat.
  const saved = savedPlanOfBranch(projectRoot);
  let draft: string;
  if (arg === undefined) {
    if (saved) return commitSavedPlan(projectRoot, saved, adfRoot);
    const drafts = listDrafts(projectRoot);
    if (drafts.length === 0) return { exitCode: 1, error: messages.saveNoDrafts };
    // Terminál nélkül a választásra hiába várnánk.
    if (!process.stdin.isTTY) return { exitCode: 1, error: messages.saveListNotTerminal(drafts) };
    // Egy vázlatnál is jön a lista: a mentés előtt látszódjon, melyik vázlatról van szó.
    const choice = await pickDraft(drafts, { input: process.stdin, output: process.stdout, save: true });
    process.stdin.pause();
    if (!choice || typeof choice !== 'object') return { exitCode: INTERRUPTED, output: messages.saveCancelled };
    draft = choice.draft;
  } else {
    // Ami nem felel meg a névszabálynak, az útvonal is lehetne: se vázlatnak, se mentett tervnek nem számít.
    if (!NAME.test(arg)) return { exitCode: 1, error: messages.saveInvalidArg(arg) };
    if (saved && saved.name === arg) return commitSavedPlan(projectRoot, saved, adfRoot);
    draft = arg;
  }

  const draftDir = join(projectRoot, DRAFTS_DIR, draft);
  if (!existsSync(draftDir)) {
    // Ha nincs ilyen vázlat, de van ilyen nevű terv-branch, oda kell váltani; az adf magától nem vált.
    const [other] = otherBranchesNamed(projectRoot, draft);
    if (other) {
      const branch = currentBranch(projectRoot);
      return { exitCode: 1, error: branch ? messages.saveWrongBranch(other, branch) : messages.saveWrongBranchDetached(other) };
    }
    return { exitCode: 1, error: messages.saveNoSuch(draft, listDrafts(projectRoot)) };
  }
  const draftLabel = `${DRAFTS_DIR}/${draft}`;
  const planLabel = `${draftLabel}/plan.md`;
  const planFile = join(draftDir, 'plan.md');
  if (!existsSync(planFile)) return { exitCode: 1, error: messages.saveNoPlanFile(planLabel) };

  const header = readHeader(planFile);
  if (!header || !('title' in header.fields)) {
    return { exitCode: 1, error: messages.saveMissingHeader(planLabel, join(adfRoot, TEMPLATE)) };
  }
  const unknown = Object.keys(header.fields).filter((field) => !DRAFT_FIELDS.includes(field));
  if (unknown.length > 0) return { exitCode: 1, error: messages.saveUnknownDraftFields(unknown) };

  // Az üres érték hiányzónak számít: azt a névadás pótolja, nem hiba.
  let type = header.fields.type || undefined;
  let name = header.fields.name || undefined;
  let size = header.fields.size || undefined;
  if (type && !TYPES.includes(type)) return { exitCode: 1, error: messages.saveBadType(type) };
  if (name && !NAME.test(name)) return { exitCode: 1, error: messages.saveBadName(name) };
  if (size && !SIZES.includes(size)) return { exitCode: 1, error: messages.saveBadSize(size) };

  // A foglaltság a típustól független: a feature és a javítás sem kaphat azonos nevet.
  if (name) {
    const occupiers = takenBy(projectRoot, name);
    if (occupiers.length > 0) return { exitCode: 1, error: messages.saveTaken(occupiers) };
  }
  const branch = currentBranch(projectRoot);
  if (!branch) return { exitCode: 1, error: messages.saveDetached };
  if (!process.stdin.isTTY) return { exitCode: 1, error: messages.saveNotTerminal };

  // Hiányos fejlécnél az ügynök javasol; a javasolt név foglaltságát a névadás maga szűri.
  if (!type || !name || !size) {
    const given: Partial<Naming> = {};
    if (type) given.type = type;
    if (name) given.name = name;
    if (size) given.size = size;
    process.stdout.write(messages.namingStarts + '\n');
    const named = await proposeNaming({
      projectRoot,
      adfRoot,
      draft,
      plan: readFileSync(planFile, 'utf8'),
      given,
      types: TYPES,
      sizes: SIZES,
      takenBy: (proposed) => takenBy(projectRoot, proposed),
    });
    if ('result' in named) return named.result;
    // A fejlécet az adf írja, csak a hiányzó sorokat.
    writeNaming(planFile, Object.fromEntries(NAMING_FIELDS.filter((field) => !given[field]).map((field) => [field, named.naming[field]])));
    ({ type, name, size } = named.naming);
  }
  const newBranch = `${type}/${name}`;
  const target = `${TYPE_DIRS[type as PlanType]}/${name}`;

  // Az összefoglaló és az egyetlen kérdés; előtte semmi nem változik.
  const lines = [messages.saveSummary(branch, planLabel, `${target}/plan.md`, newBranch)];
  const uncommitted = uncommittedFiles(projectRoot, draftLabel);
  if (uncommitted.length > 0) lines.push(messages.saveUncommitted(uncommitted));
  process.stdout.write(lines.join('\n') + '\n');
  const answer = await askYesNo(messages.saveQuestion(branch), { input: process.stdin, output: process.stdout });
  process.stdin.pause();
  if (answer === undefined) return { exitCode: INTERRUPTED, output: messages.saveCancelled };
  if (!answer) return { exitCode: 0, output: messages.saveDeclined };

  return saveDraft({ projectRoot, draftDir, planFile, branch, newBranch, target, type: type as PlanType, name: name! });
}

// A mentett terv commitja: kérdés és terminál nélkül, mint egy git commit kitöltött üzenettel.
// A plan:save a terv fájljait itt nem írja; a .session sosem kerül commitba.
function commitSavedPlan(projectRoot: string, saved: SavedPlan, adfRoot: string): Result {
  const { dir, name, branch } = saved;
  const planLabel = `${dir}/plan.md`;
  const header = readHeader(join(projectRoot, planLabel));
  if (!header || !('title' in header.fields)) {
    return { exitCode: 1, error: messages.saveMissingHeader(planLabel, join(adfRoot, TEMPLATE)) };
  }
  const unknown = Object.keys(header.fields).filter((field) => !SAVED_FIELDS.includes(field));
  if (unknown.length > 0) return { exitCode: 1, error: messages.saveUnknownSavedFields(unknown) };
  // A base értékét itt nem vizsgáljuk, az a feature:merge dolga; névadás nincs, a név az útvonalból jön.
  const size = header.fields.size || undefined;
  if (!size || !SIZES.includes(size)) return { exitCode: 1, error: messages.saveBadSize(size ?? messages.saveMissingValue) };

  const session = `${dir}/${SESSION_FILE}`;
  if (!hasChanges(projectRoot, dir, session)) return { exitCode: 0, output: messages.saveNothing(dir) };

  // Közben a Ctrl+C-t az adf figyelmen kívül hagyja, hogy az index visszatöltése előtt ne álljon le.
  const ignoreInterrupt = () => {};
  process.on('SIGINT', ignoreInterrupt);
  try {
    const pathspecs = ['--', dir, `:!${session}`];
    // Az index mentése: hibánál pontosan ez töltődik vissza, a korábbi előkészítéssel együtt.
    const tree = spawnSync('git', ['write-tree'], { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (tree.status !== 0) return { exitCode: 1, error: messages.saveSavedCommitFailed };
    const index = tree.stdout.trim();
    if (
      gitShown(['add', '-A', ...pathspecs], projectRoot) &&
      gitShown(['commit', '-m', messages.saveSavedCommitMessage(name), ...pathspecs], projectRoot)
    ) {
      return { exitCode: 0, output: messages.saveDone(branch, dir) };
    }
    try {
      mustGit(['read-tree', index], projectRoot);
    } catch (error) {
      return { exitCode: 1, error: messages.saveIndexRestoreFailed(index, (error as Error).message) };
    }
    return { exitCode: 1, error: messages.saveSavedCommitFailed };
  } finally {
    process.off('SIGINT', ignoreInterrupt);
  }
}

interface SaveDraft {
  projectRoot: string;
  draftDir: string;
  planFile: string;
  // A kiinduló branch: innen ágazik le az új, és ez kerül a fejlécbe base-ként.
  branch: string;
  newBranch: string;
  // A célmappa a projekt gyökeréhez képest, pl. docs/features/kereses.
  target: string;
  type: PlanType;
  name: string;
}

// A mentés: branch, áthelyezés, a beszélgetés-azonosító átvitele, a fejléc, commit; hibánál minden visszaáll.
// Közben a Ctrl+C-t az adf figyelmen kívül hagyja, hogy ne álljon le félúton; egy éppen futó hook megkapja.
function saveDraft(save: SaveDraft): Result {
  const ignoreInterrupt = () => {};
  process.on('SIGINT', ignoreInterrupt);
  try {
    return saveSteps(save);
  } finally {
    process.off('SIGINT', ignoreInterrupt);
  }
}

function saveSteps({ projectRoot, draftDir, planFile, branch, newBranch, target, type, name }: SaveDraft): Result {
  // (1) Ha már a branch sem jön létre, még semmi nem változott.
  if (!gitShown(['switch', '-q', '-c', newBranch], projectRoot)) return { exitCode: 1, error: messages.saveSwitchFailed };

  // A visszaállítás lépései; hibánál fordított sorrendben futnak.
  const undo: { label: string; run: () => void }[] = [];
  let reason: string;
  try {
    const original = readFileSync(planFile, 'utf8');
    const targetDir = join(projectRoot, target);
    const sessionFile = sessionFileFor(projectRoot, type, name);
    if (!sessionFile) throw new Error('git rev-parse --git-common-dir');

    // (2) A hiányzó szülőmappa (docs/features/ vagy docs/fixes/), majd az áthelyezés egy lépésben.
    const parent = dirname(targetDir);
    const created = firstMissing(parent, projectRoot);
    mkdirSync(parent, { recursive: true });
    if (created) undo.push({ label: relative(projectRoot, created) + '/', run: () => removeEmptyDirs(parent, created) });
    renameSync(draftDir, targetDir);
    undo.push({ label: relative(projectRoot, draftDir) + '/', run: () => renameSync(targetDir, draftDir) });

    // (3) A beszélgetés-azonosító a git közös könyvtárába kerül; a .session nem marad a célmappában.
    const movedSession = join(targetDir, SESSION_FILE);
    const session = existsSync(movedSession) ? readFileSync(movedSession) : undefined;
    const previous = existsSync(sessionFile) ? readFileSync(sessionFile) : undefined;
    undo.push({
      label: sessionFile,
      run: () => {
        if (previous === undefined) rmSync(sessionFile, { force: true });
        else writeFileSync(sessionFile, previous);
        if (session !== undefined) writeFileSync(movedSession, session);
      },
    });
    mkdirSync(dirname(sessionFile), { recursive: true });
    // Kézzel írt vázlatnál nincs .session: a régi, azonos nevű fájl egy idegen beszélgetésé volna.
    if (session === undefined) rmSync(sessionFile, { force: true });
    else writeFileSync(sessionFile, session);
    rmSync(movedSession, { force: true });

    // (3b) A fejlécből kikerül a type és a name, a végére a base.
    const targetPlan = join(targetDir, 'plan.md');
    undo.push({ label: relative(projectRoot, planFile), run: () => writeFileSync(targetPlan, original) });
    writeFileSync(targetPlan, savedHeader(original, branch));

    // (4) Csak a célmappa kerül a commitba, más előkészített fájl nem.
    undo.push({ label: `git reset -q -- ${target}`, run: () => mustGit(['reset', '-q', '--', target], projectRoot) });
    if (!gitShown(['add', '--', target], projectRoot)) throw new StepFailed(messages.saveCommitFailed);
    if (!gitShown(['commit', '-q', '-m', `${name}: terv`, '--', target], projectRoot)) throw new StepFailed(messages.saveCommitFailed);
    return { exitCode: 0, output: `${messages.saveDone(newBranch, target)}\n${messages.saveNowOnBranch}` };
  } catch (error) {
    reason = error instanceof StepFailed ? error.message : messages.saveStepFailed((error as Error).message);
  }

  // A visszaállítás: a fájlok, az azonosító-fájl, majd vissza az eredeti branchre, és az új branch törlése.
  // Commit nélkül az új branch kényszerítés nélkül törölhető.
  const steps = [
    ...undo.reverse(),
    { label: `git switch ${branch}`, run: () => mustGit(['switch', '-q', branch], projectRoot) },
    { label: `git branch -d ${newBranch}`, run: () => mustGit(['branch', '-q', '-d', newBranch], projectRoot) },
  ];
  const problems: string[] = [];
  for (const step of steps) {
    try {
      step.run();
    } catch (error) {
      problems.push(`${step.label}: ${(error as Error).message}`);
    }
  }
  if (problems.length === 0) return { exitCode: 1, error: reason };
  const failure = reason.replace(/^Nem mentettem: /, '').replace(/\. Minden visszaállt\.$/, '');
  return { exitCode: 1, error: messages.saveRestoreFailed(failure, problems) };
}

// A mentés egy lépésének ismert hibája, kész üzenettel.
class StepFailed extends Error {}

// A git kimenete (és egy hook kimenete) szó szerint a felhasználó elé kerül. Sikeres-e.
function gitShown(args: string[], cwd: string): boolean {
  return spawnSync('git', args, { cwd, stdio: 'inherit' }).status === 0;
}

function mustGit(args: string[], cwd: string): void {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error((result.stderr || result.error?.message || '').trim());
}

// A legkülső, még nem létező mappa a dir és a projekt gyökere között; ha a dir megvan, undefined.
function firstMissing(dir: string, projectRoot: string): string | undefined {
  let missing: string | undefined;
  for (let current = dir; current !== projectRoot && !existsSync(current); current = dirname(current)) missing = current;
  return missing;
}

// A mentett plan.md: a fejlécből kikerül a type és a name sor, a záró --- elé a base sor; máshol bájtra ugyanaz.
function savedHeader(text: string, base: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  // A sorok a sorvégükkel együtt, így az összefűzés az eredeti szöveget adja.
  const lines = text.split(/(?<=\n)/);
  const end = lines.findIndex((line, i) => i > 0 && line.trimEnd() === '---');
  const key = (line: string) => /^([^\s:#][^:]*):/.exec(line)?.[1]!.trim();
  const header = lines.slice(1, end).filter((line) => !['type', 'name'].includes(key(line) ?? ''));
  return [lines[0]!, ...header, `base: ${base}${eol}`, ...lines.slice(end)].join('');
}

// A nem commitolt (módosított, előkészített, új) fájlok a projekt gyökeréhez képest, a vázlat mappája nélkül.
function uncommittedFiles(projectRoot: string, draftLabel: string): string[] {
  const status = git(['status', '--porcelain', '-z', '--untracked-files=all', '--', '.', `:!${draftLabel}`], projectRoot) ?? '';
  const entries = status.split('\0').filter(Boolean);
  const files: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    files.push(entry.slice(3));
    // Átnevezésnél és másolásnál a következő bejegyzés a régi útvonal.
    if (/^[RC]/.test(entry)) i++;
  }
  return files;
}

// Ami a nevet foglalja: a helyi feature/<név> és fix/<név> branch, a docs/features/<név>/ és a docs/fixes/<név>/ mappa.
function takenBy(projectRoot: string, name: string): string[] {
  const types = Object.keys(TYPE_DIRS) as PlanType[];
  const branches = types
    .map((type) => `${type}/${name}`)
    .filter((branch) => git(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], projectRoot) !== undefined)
    .map((branch) => `${branch} branch`);
  const dirs = types
    .map((type) => `${TYPE_DIRS[type]}/${name}/`)
    .filter((dir) => existsSync(join(projectRoot, dir)));
  return [...branches, ...dirs];
}
