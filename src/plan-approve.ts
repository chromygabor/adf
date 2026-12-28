import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { planModel } from '../skills/shared/plan-k.mjs';
import { APPROVALS_FILE, lastPlanApproval, parseApprovals, planBlob } from './approvals.ts';
import type { Result } from './cli.ts';
import { readHeader } from './drafts.ts';
import { messages } from './messages.ts';
import { currentBranch, gitRoot, hasChanges, savedHeaderError, savedPlanOfBranch, TEMPLATE } from './saved-plan.ts';

// Az ellenőrzések sorrendje a tervé; hibánál 1-es kóddal kilép, és semmi nem változik.
export async function planApprove(args: string[], cwd: string, adfRoot: string): Promise<Result> {
  const fail = (error: string): Result => ({ exitCode: 1, error });
  const projectRoot = gitRoot(cwd);
  if (!projectRoot) return fail(messages.notGitRepo(cwd));
  const parsed = parseArgs(args);
  if ('error' in parsed) return fail(parsed.error);

  const saved = savedPlanOfBranch(projectRoot);
  if (!saved) {
    const branch = currentBranch(projectRoot);
    return fail(branch ? messages.approveNoPlan(branch) : messages.approveDetached);
  }
  const headerError = savedHeaderError(projectRoot, saved, adfRoot);
  if (headerError) return fail(headerError);

  const plan = `${saved.dir}/plan.md`;
  const template = join(adfRoot, TEMPLATE);
  const model = planModel(readFileSync(join(projectRoot, plan), 'utf8'));
  if (!model) return fail(messages.approveNoAcceptanceMarker(plan, template));
  if (model.count === 0) return fail(messages.approveNoAcceptance(plan));
  // S méretnél a rész hiányozhat, de csak ha egyik cím sem lehet a jelölő nélkül maradt „Nyitott kérdések”.
  const small = readHeader(join(projectRoot, plan))?.fields.size === 'S';
  if (!model.questionsMarked && (!small || model.unmarkedHeading)) return fail(messages.approveNoQuestionsMarker(plan, template));
  if (model.openQuestions > 0) return fail(messages.approveOpenQuestions(model.openQuestions, plan));
  if (hasChanges(projectRoot, plan)) return fail(messages.approvePlanUncommitted);

  const log = `${saved.dir}/${APPROVALS_FILE}`;
  if (hasChanges(projectRoot, log)) return fail(messages.approveLogUncommitted(log));
  const logFile = join(projectRoot, log);
  const read = parseApprovals(existsSync(logFile) ? readFileSync(logFile, 'utf8') : '');
  if ('problem' in read) return fail(messages.approveBadLine(read.line, read.problem));

  const last = lastPlanApproval(read.approvals);
  if (last && last.blob === planBlob(projectRoot, plan)) return { exitCode: 0, output: messages.approveAlready(last.date) };

  // A kimenet is kell: csőbe írva az ember nem látná, mit hagy jóvá.
  if (!process.stdin.isTTY || !process.stdout.isTTY) return fail(messages.approveNotTerminal);
  // A megmutatást, a kérdést és az írást a plan-approve terv 2. lépése készíti el.
  return fail(messages.approveNotReady);
}

// Csak a -m érvényes, az értéke szó szerint a következő argumentum.
function parseArgs(args: string[]): { note?: string } | { error: string } {
  let note: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '-m') return { error: messages.approveUnknownArg(args[i]!) };
    if (note !== undefined) return { error: messages.approveNoteTwice };
    note = args[++i];
    if (note === undefined) return { error: messages.approveNoteMissing };
    if (note.trim() === '') return { error: messages.approveNoteEmpty };
  }
  return { note };
}
