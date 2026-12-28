import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { messages } from './messages.ts';
import { planApprove } from './plan-approve.ts';
import { planReview, planVisualize } from './plan-review.ts';
import { planSave } from './plan-save.ts';
import { planStart } from './plan-start.ts';

export interface Result {
  exitCode: number;
  output?: string;
  error?: string;
}

// A package.json-t felfelé keressük, mert a lefordított kód mélyebben lesz, mint a forrás.
function packageRoot(): string {
  let dir = import.meta.dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error('Nem található az adf package.json fájlja.');
    dir = parent;
  }
  return dir;
}

export async function run(args: string[], cwd: string): Promise<Result> {
  const root = packageRoot();
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

  switch (args[0]) {
    case 'plan:start':
      return planStart(args.slice(1), cwd, root);
    case 'plan:save':
      return planSave(args.slice(1), cwd, root);
    case 'plan:approve':
      return planApprove(args.slice(1), cwd, root);
    case 'plan:review':
      return planReview(args.slice(1), cwd, root);
    case 'plan:visualize':
      return planVisualize(args.slice(1), cwd, root);
    case 'hello':
      return { exitCode: 0, output: messages.hello(version, root, cwd) };
    case '--version':
      return { exitCode: 0, output: `${version} (${root})` };
    case undefined:
    case '--help':
      return { exitCode: 0, output: messages.help };
    default:
      return { exitCode: 1, error: messages.unknownCommand(args[0]) };
  }
}
