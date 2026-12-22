import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readSessionFile, readTitle } from './drafts.ts';

export type PlanType = 'feature' | 'fix';
const TYPE_DIRS: Record<PlanType, string> = { feature: 'docs/features', fix: 'docs/fixes' };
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
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], projectRoot);
  if (!commonDir) return undefined;
  const sessionFile = join(commonDir, 'adf', 'sessions', `${type}-${name}`);
  return {
    type,
    name,
    branch,
    dir,
    title: readTitle(plan),
    modified: statSync(plan).mtime,
    sessionFile,
    session: readSessionFile(sessionFile),
  };
}

// A más (nem az aktuális) feature/<név> és fix/<név> branchek, amelyek léteznek.
export function otherBranchesNamed(projectRoot: string, name: string): string[] {
  const current = currentBranch(projectRoot);
  return [`feature/${name}`, `fix/${name}`].filter(
    (branch) => branch !== current && git(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], projectRoot) !== undefined,
  );
}

// Van-e nem commitolt változás a mappában (új, módosított vagy törölt fájl).
export function hasChanges(projectRoot: string, dir: string): boolean {
  return !!git(['status', '--porcelain', '--untracked-files=all', '--', dir], projectRoot);
}
