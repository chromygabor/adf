#!/usr/bin/env node
// A terv K-nézete: egyetlen önálló HTML-fájl a plan.md-ből (lefedettségi táblázat és részenként lenyíló kártyák).
// Sima JavaScript, külső függőség nélkül: más projektben a node_modules-ból fut, ott nincs TS.
// Az elemzés közös a renumber.mjs-sel (../shared/plan-k.mjs).
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compress, planModel, PlanSyntaxError } from '../shared/plan-k.mjs';

// A nézetek helye: a docs/drafts/ ki van zárva a gitből, a pontos kezdetű mappa pedig nem vázlat.
export const VIEWS_DIR = 'docs/drafts/.views';

export class ViewError extends Error {}

/**
 * A terv mappájából a projekt gyökere és a nézet neve: vázlatnál a vázlat neve, mentett tervnél <feature|fix>-<név>.
 * @param {string} planDir
 */
export function viewTarget(planDir) {
  const abs = resolve(planDir);
  const m = /^(.*)[\\/]docs[\\/](drafts|features|fixes)[\\/]([^\\/]+)$/.exec(abs);
  if (!m || m[3].startsWith('.')) {
    throw new ViewError(`A terv mappája nem docs/drafts/<vázlat>, docs/features/<név> vagy docs/fixes/<név>: ${planDir}`);
  }
  const [, root, kind, name] = m;
  const id = kind === 'drafts' ? name : `${kind === 'features' ? 'feature' : 'fix'}-${name}`;
  return { root, id, file: join(root, VIEWS_DIR, `${id}.html`) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A NEM (és rokonai) pirosan, a `kód` kódként.
const NEGATIVE = /(?<![\p{L}\p{N}])(NEM|NÉLKÜL|NINCS)(?![\p{L}\p{N}])/gu;
const hl = (s) => esc(s).replace(NEGATIVE, '<span class="nem">$1</span>').replace(/`([^`]+)`/g, '<code>$1</code>');
// A lépés rövid neve a fejlécbe: az első tagmondat, névelő és zárójel nélkül.
const shortName = (title) => {
  const s = title.replace(/\s*\(.*?\)\s*/g, ' ').split(/,| és /)[0].trim().replace(/^(A|Az)\s+/, '').replace(/`/g, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// Kilépési kód az eredményben („1-es kód”, „130-as kód”, „0-s kód”), ha van.
const exitCode = (res) => (/(\d+)-[eaáoö]?s kód/.exec(res) ?? [])[1] ?? '';
const plain = (s) => s.replace(/`/g, '');

/**
 * A nézet HTML-je.
 * @param {NonNullable<ReturnType<typeof planModel>>} model
 * @param {{ source: string, created: Date, openQuestions?: number }} meta
 */
export function renderView(model, { source, created, openQuestions = 0 }) {
  const { parts, steps } = model;
  const stepSets = steps.map((s) => ({ ...s, short: shortName(s.title), set: new Set(s.covers) }));
  const all = parts.flatMap((p) => p.groups.flatMap((g) => g.items));
  const coverOf = (n) => stepSets.filter((s) => s.set.has(n));
  const headOf = new Map();
  for (const p of parts) for (const g of p.groups) for (const k of g.items) headOf.set(k.n, g.head);
  const kById = new Map(all.map((k) => [k.n, k]));
  const uncovered = all.filter((k) => coverOf(k.n).length === 0).map((k) => k.n);

  const card = (k, { head, mark }) => {
    const c = exitCode(k.res);
    const cls = c === '' || c === '0' ? '' : c === '130' ? ' quit' : ' err';
    const cs = coverOf(k.n);
    return (
      `<div class="k${cls}"${mark ? ` data-k="${k.n}"` : ''}><div class="kh"><b>K${k.n}</b>${c ? `<span class="tag">kód ${c}</span>` : ''}</div>` +
      (head ? `<div class="g">${hl(head)}…</div>` : '') +
      `<div>${k.base ? '<b>alapeset</b> ' : ''}${hl(k.cond.replace(/^…\s*/, ''))}</div><div>→ ${hl(k.res)}</div>` +
      `<div class="cov">Lépés: ${cs.length ? cs.map((s) => `${esc(s.no)}. ${esc(s.short)}`).join(' · ') : '<span class="nem">nincs</span>'}</div></div>`
    );
  };

  const two = (n) => String(n).padStart(2, '0');
  const when = `${created.getFullYear()}-${two(created.getMonth() + 1)}-${two(created.getDate())} ${two(created.getHours())}:${two(created.getMinutes())}`;

  let h = `<!DOCTYPE html>
<html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>K-nézet: ${esc(plain(model.title ?? source))}</title>
<style>
:root{--bg:#fff;--fg:#1d1d1f;--mute:#5b5b60;--line:#d0d0d5;--card:#fafafa;--ok:#2e7d32;--err:#c83c3c;--quit:#8a8a8a;--c1:#dff2df;--c2:#a9dba9;--c0:#f7c9c9;--sel:#2f6fde;--nem:#b00020;--tag:#ececf0}
@media (prefers-color-scheme:dark){:root{--bg:#161618;--fg:#ececef;--mute:#a8a8b0;--line:#3a3a40;--card:#1f1f23;--ok:#5fbf5f;--err:#e06a6a;--quit:#9a9a9a;--c1:#1f3d24;--c2:#2f6b38;--c0:#5a2424;--sel:#6ea0ff;--nem:#ff7a8a;--tag:#2c2c32}}
*{box-sizing:border-box}body{font:16px/1.45 system-ui,sans-serif;margin:0 auto;max-width:900px;padding:12px;background:var(--bg);color:var(--fg)}
h1{font-size:1.3em;margin:.2em 0}h2{font-size:1.1em;margin-top:1.4em}p.expl{color:var(--mute);margin:.3em 0 .8em}
.meta{font-size:14px;color:var(--mute);border:1px solid var(--line);border-radius:6px;padding:6px 10px;background:var(--card)}
.wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:6px}
table{border-collapse:separate;border-spacing:0;font-size:14px}
th,td{border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:0;text-align:center;background:var(--bg)}
th{font-weight:600;vertical-align:bottom;padding:6px 4px;width:84px;min-width:84px;max-width:84px;white-space:normal;word-break:break-word;hyphens:auto;line-height:1.2}
th .no{display:block;font-size:1.1em}
.l{position:sticky;left:0;z-index:2;text-align:left;width:128px;min-width:128px;max-width:128px;padding:6px 8px;box-shadow:2px 0 0 var(--line)}
th.l{z-index:3}
td button{all:unset;display:block;width:100%;min-height:44px;line-height:44px;cursor:pointer;color:var(--fg);text-align:center}
td button:focus-visible,#pclose:focus-visible,summary:focus-visible{outline:3px solid var(--sel);outline-offset:-3px}
td.c1{background:var(--c1)}td.c2{background:var(--c2)}td.c0{background:var(--c0)}
td.on button{outline:3px solid var(--sel);outline-offset:-3px}
#panel{margin:10px 0;display:none}#panel.open{display:block}
#panel .ph{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600}
#pclose{min-height:44px;min-width:44px;padding:0 12px;font:inherit;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.legend{font-size:14px;color:var(--mute);margin:.5em 0}.sw{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;margin:0 4px 0 8px;border:1px solid var(--line)}
details{border:1px solid var(--line);border-radius:6px;margin:6px 0;background:var(--card)}
summary{font-weight:600;cursor:pointer;min-height:44px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:4px 10px}
details>.body{padding:0 10px 8px}
.k{border-left:4px solid var(--ok);padding:4px 8px;margin:6px 0;background:var(--bg);border-radius:0 4px 4px 0}.k.err{border-color:var(--err)}.k.quit{border-color:var(--quit)}
.kh{display:flex;gap:4px;align-items:center}.g{color:var(--mute);font-style:italic}
.tag{font-size:12px;background:var(--tag);border-radius:3px;padding:0 5px}.nem{color:var(--nem);font-weight:700}
.cov{font-size:13px;color:var(--mute);margin-top:2px}code{font-size:.92em}
.allok{margin:.6em 0;font-weight:600;color:var(--ok)}
.open{margin:.5em 0;padding:10px 12px;border:2px solid var(--err);border-radius:6px;font-weight:700;color:var(--err);background:var(--card)}
</style></head><body>
<h1>${hl(model.title ?? 'K-nézet')}</h1>
${openQuestions ? `<p class="open" role="status">Még ${openQuestions} nyitott kérdés van a tervben: a terv nincs kész, a K-sorok még változhatnak.</p>\n` : ''}<p class="meta">Gépileg készült a plan.md-ből (<code>${esc(source)}</code>), ${esc(when)}. Nem szerkeszthető: az igazság a plan.md.<br>${all.length} K-sor, ${parts.length} rész, ${steps.length} lépés.</p>
<h2>Melyik lépés melyik részt építi meg</h2>
<p class="expl">Egy sor a „Kész, ha…” egy része, egy oszlop a terv egy lépése, a cella pedig azt mondja meg, hány K-sort épít meg abból a részből az a lépés (például „16/20”: a rész 20 K-sorából 16-ot). Koppints egy számra, és alatta megjelennek a K-sorai.</p>
<div class="legend"><span class="sw" style="background:var(--c2)"></span>a rész összes sora<span class="sw" style="background:var(--c1)"></span>a sorok egy része${uncovered.length ? '<span class="sw" style="background:var(--c0)"></span>nincs lefedve' : ''}</div>
<div class="wrap"><table><thead><tr><th class="l">Rész</th>${stepSets.map((s) => `<th><span class="no">${esc(s.no)}.</span>${esc(s.short)}</th>`).join('')}${uncovered.length ? '<th>nincs lefedve</th>' : ''}</tr></thead><tbody>`;

  /** @type {Record<string, { label: string, ks: number[] }>} */
  const cells = {};
  parts.forEach((p, pi) => {
    const ks = p.groups.flatMap((g) => g.items).map((k) => k.n);
    const name = plain(p.title.replace(/\s*\(.*?\)\s*$/, ''));
    h += `<tr><td class="l">${esc(plain(p.title))}</td>`;
    stepSets.forEach((s, si) => {
      const hit = ks.filter((n) => s.set.has(n));
      if (hit.length === 0) {
        h += '<td></td>';
        return;
      }
      const id = `c${pi}-${si}`;
      cells[id] = { label: `${name} · ${s.no}. ${s.short}: ${hit.length}/${ks.length} K-sor`, ks: hit };
      h += `<td class="${hit.length === ks.length ? 'c2' : 'c1'}"><button type="button" data-cell="${id}" aria-expanded="false">${hit.length}/${ks.length}</button></td>`;
    });
    if (uncovered.length) {
      const unc = ks.filter((n) => coverOf(n).length === 0);
      if (unc.length) {
        const id = `u${pi}`;
        cells[id] = { label: `${name}: egyik lépés sem fedi le (${compress(unc)})`, ks: unc };
        h += `<td class="c0"><button type="button" data-cell="${id}" aria-expanded="false">${unc.length}</button></td>`;
      } else h += '<td>–</td>';
    }
    h += '</tr>';
  });
  h += '</tbody></table></div>\n';
  if (!uncovered.length) h += '<p class="allok">Minden K-sort lefed egy lépés.</p>\n';
  h += '<div id="panel" aria-live="polite"><div class="ph"><span id="ptitle"></span><button type="button" id="pclose">Bezár</button></div><div id="pbody"></div></div>\n';
  h += `<p class="expl">A lépések: ${stepSets.map((s) => `<b>${esc(s.no)}.</b> ${hl(s.title)}`).join(' · ')}</p>\n`;
  h += '<h2>Részek</h2>\n';
  for (const p of parts) {
    const ks = p.groups.flatMap((g) => g.items);
    const nem = ks.filter((k) => new RegExp(NEGATIVE.source, 'u').test(k.res)).length;
    h += `<details><summary>${hl(p.title)} <span class="tag">${ks.length} sor</span><span class="tag">NEM: ${nem}</span></summary><div class="body">`;
    for (const g of p.groups) {
      if (g.head) h += `<div class="g">${hl(g.head)}…</div>`;
      for (const k of g.items) h += card(k, { mark: true });
    }
    h += '</div></details>\n';
  }
  // A cellák kártyái előre legyártva: futásidőben nincs szövegfeldolgozás.
  const tpl = Object.fromEntries(
    Object.entries(cells).map(([id, c]) => [
      id,
      { label: c.label, html: c.ks.map((n) => card(kById.get(n), { head: headOf.get(n) })).join('') },
    ]),
  );
  h += `<script>
const CELLS=${JSON.stringify(tpl).replace(/</g, '\\u003c')};
const panel=document.getElementById('panel'),pt=document.getElementById('ptitle'),pb=document.getElementById('pbody');let cur=null;
function close(){if(cur){cur.setAttribute('aria-expanded','false');cur.parentElement.classList.remove('on');}cur=null;panel.classList.remove('open');}
document.querySelectorAll('button[data-cell]').forEach(b=>b.addEventListener('click',()=>{
  if(cur===b){close();return;} close(); const c=CELLS[b.dataset.cell]; pt.textContent=c.label; pb.innerHTML=c.html;
  cur=b; b.setAttribute('aria-expanded','true'); b.parentElement.classList.add('on'); panel.classList.add('open');
  panel.scrollIntoView({block:'nearest',behavior:'smooth'});
}));
document.getElementById('pclose').addEventListener('click',()=>{const b=cur;close();if(b)b.focus();});
</script>
</body></html>
`;
  return { html: h, uncovered, cells: Object.keys(cells).length };
}

/**
 * A parancs. A --open-ok kapcsolóval nyitott kérdés mellett is elkészül, egy figyelmeztető sávval (adf-plan-visualize).
 * @param {string[]} argv
 */
export function main(argv) {
  const openOk = argv.includes('--open-ok');
  const args = argv.filter((a) => a !== '--open-ok');
  const [arg] = args;
  if (!arg || args.length > 1) {
    console.error('Használat: node view.mjs [--open-ok] <terv mappája vagy plan.md>');
    return 1;
  }
  const file = existsSync(arg) && statSync(arg).isDirectory() ? join(arg, 'plan.md') : arg;
  if (!existsSync(file)) {
    console.error(`Nincs ilyen fájl: ${file}`);
    return 1;
  }
  try {
    const target = viewTarget(dirname(resolve(file)));
    const model = planModel(readFileSync(file, 'utf8'));
    if (!model) throw new ViewError('Nincs „Kész, ha…” rész (a adf:acceptance jelölő hiányzik).');
    if (model.openQuestions && !openOk) {
      console.log('A terv „Nyitott kérdések” részében még van kérdés, ezért a nézet nem készült el.');
      return 2;
    }
    if (model.count === 0) throw new ViewError('A „Kész, ha…” részben nincs K-sor.');
    const source = relative(target.root, resolve(file)).split('\\').join('/');
    const { html, uncovered } = renderView(model, { source, created: new Date(), openQuestions: model.openQuestions });
    mkdirSync(dirname(target.file), { recursive: true });
    writeFileSync(target.file, html);
    console.log(`A K-nézet elkészült: ${target.file}`);
    console.log(`Megnyitás: ${pathToFileURL(target.file).href}`);
    console.log(`${model.count} K-sor, ${model.parts.length} rész, ${model.steps.length} lépés.`);
    console.log(uncovered.length ? `Egyetlen lépés sem fedi le: ${compress(uncovered)}` : 'Minden K-sort lefed egy lépés.');
    if (model.openQuestions) console.log(`A tervben még ${model.openQuestions} nyitott kérdés van; a nézet tetején ezt egy sáv jelzi.`);
    return 0;
  } catch (error) {
    if (!(error instanceof ViewError || error instanceof PlanSyntaxError)) throw error;
    console.error(`${error.message}\nFájl: ${file}`);
    return 1;
  }
}

// Csak közvetlen futtatáskor; a node_modules-beli symlink miatt a valódi útvonalakat hasonlítjuk.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
