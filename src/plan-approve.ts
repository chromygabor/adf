import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { acceptanceText, planModel, PlanSyntaxError } from '../skills/shared/plan-k.mjs';
import { APPROVALS_FILE, lastPlanApproval, parseApprovals, type PlanApproval, planApprovalRow, planBlob } from './approvals.ts';
import type { Result } from './cli.ts';
import { askYesNo, readHeader } from './drafts.ts';
import { messages } from './messages.ts';
import { INTERRUPTED } from './plan-start.ts';
import {
  commitOrRestoreIndex,
  currentBranch,
  git,
  gitRoot,
  gitShown,
  hasChanges,
  ignoringInterrupt,
  type SavedPlan,
  savedHeaderError,
  savedPlanOfBranch,
  TEMPLATE,
} from './saved-plan.ts';


// Az ellenőrzések sorrendje a tervé, az igen válaszig semmit nem ír; hibánál 1-es kóddal kilép, és semmi nem változik.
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
  const fields = readHeader(join(projectRoot, plan))?.fields ?? {};
  // Az ujjlenyomat a szöveg olvasása előtt készül: ami utána változik, azt az igen válasz utáni ellenőrzés megfogja.
  const blob = planBlob(projectRoot, plan);
  const text = readFileSync(join(projectRoot, plan), 'utf8');
  let model: ReturnType<typeof planModel>;
  try {
    model = planModel(text);
  } catch (error) {
    if (!(error instanceof PlanSyntaxError)) throw error;
    return fail(messages.approveSyntaxError(error.message, plan));
  }
  if (!model) return fail(messages.approveNoAcceptanceMarker(plan, template));
  if (model.count === 0) return fail(messages.approveNoAcceptance(plan));
  // S méretnél a rész hiányozhat, de csak ha egyik cím sem lehet a jelölő nélkül maradt „Nyitott kérdések”.
  const small = fields.size === 'S';
  if (!model.questionsMarked && (!small || model.unmarkedHeading)) return fail(messages.approveNoQuestionsMarker(plan, template));
  if (model.openQuestions > 0) return fail(messages.approveOpenQuestions(model.openQuestions, plan));
  if (hasChanges(projectRoot, plan)) return fail(messages.approvePlanUncommitted);

  const log = `${saved.dir}/${APPROVALS_FILE}`;
  if (hasChanges(projectRoot, log)) return fail(messages.approveLogUncommitted(log));
  const logFile = join(projectRoot, log);
  const oldLog = readLog(logFile);
  const read = parseApprovals(oldLog?.toString('utf8') ?? '');
  if ('problem' in read) return fail(messages.approveBadLine(read.line, read.problem));

  const last = lastPlanApproval(read.approvals);
  if (last && last.blob === blob) return { exitCode: 0, output: messages.approveAlready(last.date) };

  // A kimenet is kell: csőbe írva az ember nem látná, mit hagy jóvá.
  if (!process.stdin.isTTY || !process.stdout.isTTY) return fail(messages.approveNotTerminal);

  process.stdout.write(messages.approveDetails(fields.title ?? '', fields.size ?? '', acceptanceText(text) ?? '') + '\n');
  if (last && blob) showDifference(projectRoot, last, blob);
  const answer = await askYesNo(messages.approveQuestion, { input: process.stdin, output: process.stdout, endLine: true });
  process.stdin.pause();
  if (answer === undefined) return { exitCode: INTERRUPTED, output: messages.approveCancelled };
  if (!answer) return { exitCode: 0, output: messages.approveDeclined };

  // Csak azt szabad jóváhagyni, amit az ember látott: a kérdés közben semmi nem változhatott.
  if (currentBranch(projectRoot) !== saved.branch) return fail(messages.approveBranchChanged);
  if (!blob || planBlob(projectRoot, plan) !== blob) return fail(messages.approvePlanChanged);
  const newLog = readLog(logFile);
  const sameLog = oldLog && newLog ? oldLog.equals(newLog) : oldLog === newLog;
  if (!sameLog || hasChanges(projectRoot, log)) return fail(messages.approveLogChanged);

  return ignoringInterrupt(() => writeApproval({ projectRoot, saved, plan, log, oldLog, row: planApprovalRow(blob, parsed.note) }));
}

function readLog(file: string): Buffer | undefined {
  return existsSync(file) ? readFileSync(file) : undefined;
}

// Az előző jóváhagyás dátuma és a terv azóta történt változása, lapozó nélkül.
function showDifference(projectRoot: string, last: PlanApproval, blob: string): void {
  if (git(['cat-file', '-e', `${last.blob}^{blob}`], projectRoot) === undefined) {
    process.stdout.write(messages.approveNoPrevious + '\n\n');
    return;
  }
  process.stdout.write(messages.approvePrevious(last.date) + '\n');
  gitShown(['--no-pager', 'diff', last.blob, blob], projectRoot);
  process.stdout.write('\n');
}

interface WriteApproval {
  projectRoot: string;
  saved: SavedPlan;
  plan: string;
  log: string;
  // A napló a kérdés előtt; undefined, ha még nem volt.
  oldLog: Buffer | undefined;
  row: string;
}

// Egy sort fűz a napló végére, és csak a naplót commitolja; hibánál a napló és az index visszaáll.
function writeApproval({ projectRoot, saved, plan, log, oldLog, row }: WriteApproval): Result {
  const logFile = join(projectRoot, log);
  const restoreLog = () => (oldLog ? writeFileSync(logFile, oldLog) : rmSync(logFile, { force: true }));
  // Ha az utolsó sor végéről hiányzik a sorvég, előbb azt pótolja, különben a két sor összetapadna.
  const separator = oldLog?.length && oldLog.at(-1) !== 0x0a ? '\n' : '';
  try {
    appendFileSync(logFile, `${separator}${row}\n`);
  } catch (error) {
    try {
      // Ha az írás félbeszakadt (például betelt a lemez), a sor eleje sem maradhat ott.
      restoreLog();
    } catch {
      // Ha a fájl nem írható, nem is változott.
    }
    return { exitCode: 1, error: messages.approveNotWritten(log, (error as Error).message.split(', ')[0]!) };
  }
  const result = commitOrRestoreIndex(projectRoot, messages.approveCommitMessage(saved.name), [log]);
  if (result === 'done') return { exitCode: 0, output: messages.approveDone(plan) };
  restoreLog();
  if (result === 'failed') return { exitCode: 1, error: messages.approveCommitFailed };
  return { exitCode: 1, error: messages.approveIndexRestoreFailed(result.restoreFailed.tree, result.restoreFailed.problem) };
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
