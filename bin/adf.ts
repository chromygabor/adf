#!/usr/bin/env node
import { run } from '../src/cli.ts';

const result = await run(process.argv.slice(2), process.cwd());
if (result.output) console.log(result.output);
if (result.error) console.error(result.error);
process.exitCode = result.exitCode;
