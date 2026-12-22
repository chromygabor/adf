#!/usr/bin/env node
// A K-nézet S méretnél, a jóváhagyás előtt: a view.mjs kódja, nyitott kérdésnél megtagadva (--open-ok nélkül).
// Nincs saját logikája. A testvérskill mappáját importtal érjük el, mert a Node a modul valódi helyéből oldja fel
// (követi a .claude/skills linket); a parancssori „../” viszont betű szerint vonódik össze, és nem követné.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { main as view } from '../adf-plan-review/view.mjs';

/** @param {string[]} args */
export function main(args) {
  if (args.length !== 1 || args[0] === '--open-ok') {
    console.error('Használat: node view.mjs <terv mappája vagy plan.md>');
    return 1;
  }
  return view(args);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
