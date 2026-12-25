// Regression guard for near-duplicate question retirement and schedule spacing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const schedule = JSON.parse(fs.readFileSync(path.join(root, 'schedule.json'), 'utf8')).days;

const m = html.match(/const DUP_GROUPS = (\[[\s\S]*?\n\]);/);
if (!m) throw new Error('DUP_GROUPS block not found');
const DUP_GROUPS = Function(`"use strict"; return ${m[1]};`)();
const aliases = new Set(DUP_GROUPS.flatMap(g => g.slice(1)));
const groupOf = new Map(DUP_GROUPS.flatMap((g, i) => g.map(id => [id, i])));

let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } };
const assert = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } };

assert(Object.keys(schedule).length === 150, 'expected 150 frozen days');
assert(new Set(DUP_GROUPS.flat()).size === DUP_GROUPS.flat().length, 'duplicate id across DUP_GROUPS');
assert(new Set(DUP_GROUPS.map(g => g[0])).size === DUP_GROUPS.length, 'duplicate canonical in DUP_GROUPS');

const occurrences = new Map();
const groupOccurrences = new Map();
for (let day = 1; day <= 150; day++) {
  const ids = schedule[String(day)];
  if (!Array.isArray(ids) || ids.length !== 10) { check(false, `day ${day} must have 10 ids`); continue; }
  for (const id of ids) {
    if (!occurrences.has(id)) occurrences.set(id, []);
    occurrences.get(id).push(day);
    if (day >= 39) check(!aliases.has(id), `retired alias ${id} appears on day ${day}`);
    if (groupOf.has(id)) {
      const g = groupOf.get(id);
      if (!groupOccurrences.has(g)) groupOccurrences.set(g, []);
      groupOccurrences.get(g).push(day);
    }
  }
}
for (const [id, days] of occurrences) {
  for (let i = 1; i < days.length; i++) {
    if (days[i] >= 39) check(days[i] - days[i - 1] > 60, `${id} repeats ${days[i - 1]} -> ${days[i]} (${days[i] - days[i - 1]}d)`);
  }
}
for (const [g, days] of groupOccurrences) {
  days.sort((a, b) => a - b);
  for (let i = 1; i < days.length; i++) {
    if (days[i] >= 39) check(days[i] - days[i - 1] > 60, `group ${DUP_GROUPS[g].join('/')} repeats ${days[i - 1]} -> ${days[i]} (${days[i] - days[i - 1]}d)`);
  }
}
if (fails) { console.log(`FAILURES ${fails}`); process.exit(1); }
console.log(`All schedule-dedupe assertions passed (${DUP_GROUPS.length} groups, ${aliases.size} aliases retired, Days 39-150 clean, >60d spacing).`);
