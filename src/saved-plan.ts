import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readHeader, readSessionFile } from './drafts.ts';
import { messages } from './messages.ts';

export type PlanType = 'feature' | 'fix';
export const TYPE_DIRS: Record<PlanType, string> = { feature: 'docs/features', fix: 'docs/fixes' };
export const SIZES = ['S', 'M', 'L'];
// A tervsablon az adf mappájához képest.
export const TEMPLATE = 'skills/adf-plan/plan-template.hu.md';
// A mentett terv fejlécében csak ezek lehetnek: a típus és a név az útvonalból jön.
const SAVED_FIELDS = ['title', 'size', 'base'];
// A névszabály: a vázlat, a feature és a javítás neve is ilyen.
export const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BRANCH = /^(feature|fix)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

// A plan:save után a terv a saját branchén, a végleges helyén van.
export interface SavedPlan {
  type: PlanType;
  name: string;
  branch: string;
  // A terv mappája a projekt gyökeréhez képest, pl. docs/features/plan-save.
  dir: string;
  title?: string;
  modified: Date;
  // A beszélgetés-azonosító helye: a git közös könyvtárában, így nem kerülhet commitba, és minden worktree látja.
  sessionFile: string;
  session?: string;
}

// A git kimenete sorvég nélkül, vagy undefined, ha a parancs hibával állt meg.
export function git(args: string[], cwd: string): string | undefined {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\r?\n$/, '');
  } catch {
    return undefined;
  }
}

// A git kimenete (és egy hook kimenete) szó szerint a felhasználó elé kerül. Sikeres-e.
export function gitShown(args: string[], cwd: string): boolean {
  return spawnSync('git', args, { cwd, stdio: 'inherit' }).status === 0;
}

export function mustGit(args: string[], cwd: string): void {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error((result.stderr || result.error?.message || '').trim());
}

// Közben a Ctrl+C-t az adf figyelmen kívül hagyja, hogy ne álljon le félúton; egy éppen futó hook megkapja.
export function ignoringInterrupt<T>(run: () => T): T {
  const ignore = () => {};
  process.on('SIGINT', ignore);
  try {
    return run();
  } finally {
    process.off('SIGINT', ignore);
  }
}

// A restoreFailed: az index sem állt vissza; a tree a mentett index azonosítója, a problem a git hibája.
export type CommitResult = 'done' | 'failed' | { restoreFailed: { tree: string; problem: string } };

// Csak a megadott útvonalakat commitolja; hibánál az index pontosan a korábbi lesz, a korábbi előkészítéssel együtt.
// A munkafához nem nyúl. Az ignoringInterrupt alatt kell hívni, hogy az index visszatöltése előtt ne álljon le.
export function commitOrRestoreIndex(projectRoot: string, message: string, paths: string[]): CommitResult {
  const written = spawnSync('git', ['write-tree'], { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  if (written.status !== 0) return 'failed';
  const tree = written.stdout.trim();
  if (gitShown(['add', '-A', '--', ...paths], projectRoot) && gitShown(['commit', '-m', message, '--', ...paths], projectRoot)) return 'done';
  try {
    mustGit(['read-tree', tree], projectRoot);
  } catch (error) {
    return { restoreFailed: { tree, problem: (error as Error).message } };
  }
  return 'failed';
}

export function gitRoot(cwd: string): string | undefined {
  return git(['rev-parse', '--show-toplevel'], cwd) || undefined;
}

export function currentBranch(projectRoot: string): string | undefined {
  return git(['symbolic-ref', '--short', '-q', 'HEAD'], projectRoot) || undefined;
}

// Csak az aktuális branch mentett terve számít: feature/<név> → docs/features/<név>/plan.md, fix/<név> → docs/fixes/<név>/plan.md.
export function savedPlanOfBranch(projectRoot: string): SavedPlan | undefined {
  const branch = currentBranch(projectRoot);
  const match = branch && BRANCH.exec(branch);
  if (!branch || !match) return undefined;
  const type = match[1] as PlanType;
  const name = match[2]!;
  const dir = `${TYPE_DIRS[type]}/${name}`;
  const plan = join(projectRoot, dir, 'plan.md');
  if (!existsSync(plan)) return undefined;
  const sessionFile = sessionFileFor(projectRoot, type, name);
  if (!sessionFile) return undefined;
  return {
    type,
    name,
    branch,
    dir,
    title: readHeader(plan)?.fields.title || undefined,
    modified: statSync(plan).mtime,
    sessionFile,
    session: readSessionFile(sessionFile),
  };
}

// A mentett terv fejlécének hibája, vagy undefined, ha rendben van. A plan:save és a plan:approve is ezt használja.
export function savedHeaderError(projectRoot: string, { dir }: SavedPlan, adfRoot: string): string | undefined {
  const planLabel = `${dir}/plan.md`;
  const header = readHeader(join(projectRoot, planLabel));
  if (!header || !('title' in header.fields)) return messages.saveMissingHeader(planLabel, join(adfRoot, TEMPLATE));
  const unknown = Object.keys(header.fields).filter((field) => !SAVED_FIELDS.includes(field));
  if (unknown.length > 0) return messages.saveUnknownSavedFields(unknown);
  // A base értékét itt nem vizsgáljuk, az a feature:merge dolga; névadás nincs, a név az útvonalból jön.
  const size = header.fields.size || undefined;
  if (!size || !SIZES.includes(size)) return messages.saveBadSize(size ?? messages.saveMissingValue);
  return undefined;
}

// A mentett terv beszélgetés-azonosítójának helye: a git közös könyvtárában, így worktree-ből is ugyanaz.
export function sessionFileFor(projectRoot: string, type: PlanType, name: string): string | undefined {
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], projectRoot);
  return commonDir ? join(commonDir, 'adf', 'sessions', `${type}-${name}`) : undefined;
}

// A más (nem az aktuális) feature/<név> és fix/<név> branchek, amelyek léteznek.
export function otherBranchesNamed(projectRoot: string, name: string): string[] {
  const current = currentBranch(projectRoot);
  return [`feature/${name}`, `fix/${name}`].filter(
    (branch) => branch !== current && git(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], projectRoot) !== undefined,
  );
}

// Van-e nem commitolt változás a mappában (új, módosított vagy törölt fájl); az exclude útvonalak nem számítanak.
export function hasChanges(projectRoot: string, dir: string, ...exclude: string[]): boolean {
  const pathspecs = [dir, ...exclude.map((path) => `:!${path}`)];
  return !!git(['status', '--porcelain', '--untracked-files=all', '--', ...pathspecs], projectRoot);
}

// Az üres mappákat törli, belülről kifelé, legfeljebb a topmost mappáig. Fájlt nem töröl.
export function removeEmptyDirs(innermost: string, topmost: string): void {
  let dir = innermost;
  while (existsSync(dir) && readdirSync(dir).length === 0) {
    rmdirSync(dir);
    if (dir === topmost) return;
    dir = dirname(dir);
  }
}
