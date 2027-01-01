import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { APPROVALS_FILE } from './approvals.ts';
import type { Result } from './cli.ts';
import { DRAFTS_DIR, listDrafts, pickDraft } from './drafts.ts';
import { messages } from './messages.ts';
import { claudeFailure, draftTarget, INTERRUPTED, runClaude, savedTarget, type Target } from './plan-start.ts';
import { currentBranch, gitRoot, hasChanges, NAME, otherBranchesNamed, savedPlanOfBranch } from './saved-plan.ts';

// A két parancs egy-egy skill második belépője: új beszélgetést nyit a meglévő tervhez, és a skillt hívja.
interface SkillCommand {
  command: string;
  skill: string;
  // A Remote Control nevének vége: ebből látszik, melyik parancs beszélgetése.
  suffix: string;
}

export const planReview = (args: string[], cwd: string, adfRoot: string) =>
  runSkill({ command: 'plan:review', skill: 'adf-plan-review', suffix: 'review' }, args, cwd, adfRoot);

export const planVisualize = (args: string[], cwd: string, adfRoot: string) =>
  runSkill({ command: 'plan:visualize', skill: 'adf-plan-visualize', suffix: 'visualize' }, args, cwd, adfRoot);

async function runSkill({ command, skill, suffix }: SkillCommand, args: string[], cwd: string, adfRoot: string): Promise<Result> {
  const projectRoot = gitRoot(cwd);
  if (!projectRoot) return { exitCode: 1, error: messages.notGitRepo(cwd) };

  const [name] = args;
  if (args.length > 1 || (name !== undefined && !NAME.test(name))) {
    return { exitCode: 1, error: messages.skillInvalidArgs(command) };
  }
  const skillFile = `.claude/skills/${skill}/SKILL.md`;
  if (!existsSync(join(projectRoot, skillFile))) return { exitCode: 1, error: messages.skillMissing(skillFile) };

  // A tervet ugyanúgy keressük, mint a plan:start, csak új terv nem indulhat.
  const saved = savedPlanOfBranch(projectRoot);
  let target: Target;
  if (name) {
    if (saved && saved.name === name) target = savedTarget(projectRoot, saved);
    else if (existsSync(join(projectRoot, DRAFTS_DIR, name))) target = draftTarget(projectRoot, name);
    else {
      const branches = otherBranchesNamed(projectRoot, name);
      if (branches.length > 0) return { exitCode: 1, error: messages.otherBranch(name, branches, command) };
      return { exitCode: 1, error: messages.saveNoSuch(name, listDrafts(projectRoot)) };
    }
  } else {
    const drafts = listDrafts(projectRoot);
    if (drafts.length === 0 && !saved) return { exitCode: 1, error: messages.skillNoPlans };
    if (!process.stdin.isTTY) return { exitCode: 1, error: messages.skillNotTerminal(command, drafts, saved) };
    const choice = await pickDraft(drafts, { input: process.stdin, output: process.stdout, saved, existing: true });
    process.stdin.pause();
    if (!choice || choice === 'new') return { exitCode: INTERRUPTED, output: messages.skillCancelled };
    target = choice === 'saved' ? savedTarget(projectRoot, saved!) : draftTarget(projectRoot, choice.draft);
  }

  const planLabel = `${target.label}/plan.md`;
  if (!existsSync(join(target.dir, 'plan.md'))) return { exitCode: 1, error: messages.saveNoPlanFile(planLabel) };

  // A run() csak a végén ír ki, ennek viszont a beszélgetés előtt kell megjelennie.
  console.log(messages.skillStarting(skill, planLabel));
  // Az új beszélgetés azonosítóját nem tároljuk: a plan:start --resume a tervező beszélgetést folytatja.
  const failure = runClaude([`/${skill} ${target.label}`], `${target.remoteName}/${suffix}`, projectRoot, adfRoot);
  if (failure) return claudeFailure(failure);
  // A napló változása nem számít: a plan:save kihagyná.
  if (target.saved && hasChanges(projectRoot, target.saved.dir, `${target.saved.dir}/${APPROVALS_FILE}`)) {
    return { exitCode: 0, output: messages.uncommitted(target.saved, currentBranch(projectRoot)) };
  }
  return { exitCode: 0 };
}
