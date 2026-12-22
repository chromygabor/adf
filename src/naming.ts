import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Result } from './cli.ts';
import { askAccept } from './drafts.ts';
import { messages } from './messages.ts';
import { NAME } from './saved-plan.ts';

// A névadó útmutató az adf saját mappájában van, így más projektben is megvan (5.10).
const NAMING_GUIDE = 'skills/adf-plan/naming-guide.hu.md';
// Ennyi egymás utáni használhatatlan javaslat után feladja.
const MAX_UNUSABLE = 3;
// A Ctrl+C-vel megszakított parancs szokásos kilépési kódja.
const INTERRUPTED = 130;

export const NAMING_FIELDS = ['type', 'name', 'size'] as const;
export type NamingField = (typeof NAMING_FIELDS)[number];
export type Naming = Record<NamingField, string>;

// Egy kör egy javaslat: mind a négy mező kötelező.
const SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['feature', 'fix'] },
    name: { type: 'string', pattern: NAME.source },
    size: { type: 'string', enum: ['S', 'M', 'L'] },
    reason: { type: 'string' },
  },
  required: ['type', 'name', 'size', 'reason'],
  additionalProperties: false,
});

interface NamingOptions {
  projectRoot: string;
  adfRoot: string;
  // A vázlat neve, a hibaüzenetben a feature:start parancshoz.
  draft: string;
  // A terv teljes szövege.
  plan: string;
  // A fejlécben már meglévő értékek: az ügynök változatlanul adja vissza őket.
  given: Partial<Naming>;
  types: string[];
  sizes: string[];
  // Ami a nevet foglalja; üres, ha szabad.
  takenBy: (name: string) => string[];
}

// A névadás a terminálban, az adf kérdéseivel; minden kör egy claude -p hívás.
// Elfogadáskor a javaslatot adja vissza, különben a parancs eredményét (hiba vagy Ctrl+C).
export async function proposeNaming(options: NamingOptions): Promise<{ naming: Naming } | { result: Result }> {
  const guide = readFileSync(join(options.adfRoot, NAMING_GUIDE), 'utf8');
  let input = messages.namingPrompt(guide, options.given, options.plan);
  let session: string | undefined;
  let unusable = 0;
  for (;;) {
    const answer = askClaude(input, session, options.projectRoot);
    if ('result' in answer) return answer;
    if ('fatal' in answer) return { result: { exitCode: 1, error: messages.namingUnusable(answer.fatal, options.draft) } };
    session = answer.session;
    const reason = problemWith(answer.proposal, options);
    if (reason) {
      // A használhatatlan javaslatot a felhasználó nem látja; az ügynök az okkal együtt újat ad.
      if (++unusable >= MAX_UNUSABLE) return { result: { exitCode: 1, error: messages.namingUnusable(reason, options.draft) } };
      input = messages.namingRetry(reason);
      continue;
    }
    unusable = 0;
    const { type, name, size, reason: why } = answer.proposal as Naming & { reason: string };
    process.stdout.write(messages.namingProposal(type, name, size, why) + '\n');
    const accepted = await askAccept(messages.namingQuestion, { input: process.stdin, output: process.stdout });
    process.stdin.pause();
    if (accepted === undefined) return { result: { exitCode: INTERRUPTED, output: messages.saveCancelled } };
    if (accepted === true) return { naming: { type, name, size } };
    input = messages.namingFeedback(accepted.text);
  }
}

type Answer = { proposal: Record<string, unknown>; session: string } | { fatal: string } | { result: Result };

// Egy kör: a prompt a standard bemeneten megy, nem argumentumként (a --tools több értéket is elfogad,
// és egy argumentum legfeljebb 128 KB lehet). Az ügynök eszköz nélkül fut, mindent a promptban kap.
function askClaude(input: string, session: string | undefined, projectRoot: string): Answer {
  const args = [
    '-p',
    ...(session ? ['--resume', session] : []),
    '--output-format',
    'json',
    '--json-schema',
    SCHEMA,
    '--tools',
    '',
    '--strict-mcp-config',
  ];
  const run = spawnSync('claude', args, {
    cwd: projectRoot,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.error) {
    const error = run.error as NodeJS.ErrnoException;
    return { result: { exitCode: 1, error: error.code === 'ENOENT' ? messages.missingClaude : messages.claudeFailed(error.message) } };
  }
  let reply: { is_error?: unknown; result?: unknown; subtype?: unknown; session_id?: unknown; structured_output?: unknown };
  try {
    reply = JSON.parse(run.stdout);
  } catch {
    return { fatal: messages.namingUnreadable };
  }
  if (!reply || typeof reply !== 'object') return { fatal: messages.namingUnreadable };
  if (reply.is_error) {
    const reason = [reply.result, reply.subtype].find((text) => typeof text === 'string' && text.trim());
    return { fatal: (reason as string | undefined)?.trim() ?? messages.namingClaudeError };
  }
  const proposal = reply.structured_output;
  if (!proposal || typeof proposal !== 'object') return { fatal: messages.namingNoStructured };
  // A további körök ezt a beszélgetést folytatják.
  if (typeof reply.session_id !== 'string' || !reply.session_id) return { fatal: messages.namingUnreadable };
  return { proposal: proposal as Record<string, unknown>, session: reply.session_id };
}

// Miért nem használható a javaslat; undefined, ha jó.
function problemWith(proposal: Record<string, unknown>, { given, types, sizes, takenBy }: NamingOptions): string | undefined {
  const value = (field: string) => (typeof proposal[field] === 'string' ? (proposal[field] as string) : undefined);
  for (const field of NAMING_FIELDS) {
    const wanted = given[field];
    if (wanted !== undefined && value(field) !== wanted) return messages.namingReasonChanged(field, wanted, value(field));
  }
  const type = value('type');
  const name = value('name');
  const size = value('size');
  if (!type || !types.includes(type)) return messages.namingReasonType(type);
  if (!name || !NAME.test(name)) return messages.namingReasonName(name);
  if (!size || !sizes.includes(size)) return messages.namingReasonSize(size);
  if (typeof proposal.reason !== 'string') return messages.namingReasonMissing;
  const occupiers = takenBy(name);
  if (occupiers.length > 0) return messages.namingReasonTaken(occupiers);
  return undefined;
}

// A hiányzó sorokat a title sor után szúrja be; a meglévőket nem bántja, a terv többi része bájtra változatlan.
// Az üres értékű sor (pl. „name:”) hiányzónak számít: azt helyben tölti ki, hogy ne legyen kétszer ugyanaz a mező.
export function writeNaming(planFile: string, values: Partial<Naming>): void {
  const text = readFileSync(planFile, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  // A sorok a sorvégükkel együtt, így az összefűzés az eredeti szöveget adja.
  const lines = text.split(/(?<=\n)/);
  const end = lines.findIndex((line, i) => i > 0 && line.trimEnd() === '---');
  const key = (line: string) => /^([^\s:#][^:]*):(.*)$/.exec(line.replace(/\r?\n$/, ''));
  const insert: string[] = [];
  for (const field of NAMING_FIELDS) {
    const value = values[field];
    if (value === undefined) continue;
    const empty = lines.findIndex((line, i) => i > 0 && i < end && key(line)?.[1]!.trim() === field);
    if (empty >= 0) lines[empty] = `${field}: ${value}${eol}`;
    else insert.push(`${field}: ${value}${eol}`);
  }
  const title = lines.findIndex((line, i) => i > 0 && i < end && key(line)?.[1]!.trim() === 'title');
  lines.splice(title + 1, 0, ...insert);
  writeFileSync(planFile, lines.join(''));
}
