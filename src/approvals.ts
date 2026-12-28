import { git } from './saved-plan.ts';

// A jóváhagyási napló a terv mappájában: soronként egy JSON-objektum, csak hozzáírni lehet.
export const APPROVALS_FILE = 'approvals.jsonl';

export interface PlanApproval {
  // ÉÉÉÉ-HH-NN
  date: string;
  type: 'plan';
  // A jóváhagyott plan.md teljes, 40 jegyű ujjlenyomata (git hash-object).
  blob: string;
  note?: string;
}

// A code sor többi mezőjét a code:approve dönti el, addig nem vizsgáljuk.
export interface CodeApproval {
  date: string;
  type: 'code';
}

export type Approval = PlanApproval | CodeApproval;
export type ApprovalProblem = 'empty' | 'json' | 'object' | 'date' | 'type' | 'blob' | 'note';

// A napló sorai, vagy az első hibás sor száma és hibája. Hibás sort nem ugrunk át: egy régebbi jóváhagyás tűnhetne az utolsónak.
export function parseApprovals(text: string): { approvals: Approval[] } | { line: number; problem: ApprovalProblem } {
  if (text === '') return { approvals: [] };
  const approvals: Approval[] = [];
  // Az utolsó sor sorvége nem kezd új sort; a hiánya nem hiba.
  for (const [i, line] of text.replace(/\n$/, '').split('\n').entries()) {
    const parsed = parseLine(line);
    if (typeof parsed === 'string') return { line: i + 1, problem: parsed };
    approvals.push(parsed);
  }
  return { approvals };
}

function parseLine(line: string): Approval | ApprovalProblem {
  if (line.trim() === '') return 'empty';
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return 'json';
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'object';
  const row = value as Record<string, unknown>;
  if (!isDate(row.date)) return 'date';
  if (row.type !== 'plan' && row.type !== 'code') return 'type';
  if (row.type === 'plan') {
    if (typeof row.blob !== 'string' || !/^[0-9a-f]{40}$/.test(row.blob)) return 'blob';
    if ('note' in row && typeof row.note !== 'string') return 'note';
  }
  return row as unknown as Approval;
}

// Létező nap, ÉÉÉÉ-HH-NN alakban.
function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Mindig az utolsó plan sor számít; az utána álló code sor nem írja felül.
export function lastPlanApproval(approvals: Approval[]): PlanApproval | undefined {
  return approvals.findLast((approval) => approval.type === 'plan');
}

// Az új jóváhagyás sora, sorvég nélkül. A dátum a helyi nap.
export function planApprovalRow(blob: string, note?: string, now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return JSON.stringify({ date, type: 'plan', blob, note } satisfies PlanApproval);
}

// A terv ujjlenyomata; a plan a projekt gyökeréhez képest értendő.
export function planBlob(projectRoot: string, plan: string): string | undefined {
  return git(['hash-object', '--', plan], projectRoot);
}
