#!/usr/bin/env node
// Validates an implementation plan against the dark-factory-plan/1 format
// (templates/plan-format.md) and checks that one unit is ready to run.
// Rules, not judgement: the readiness command and the orchestrator's preflight act on
// its output. No dependencies: Node built-ins only.
//
// Usage:
//   node check-plan.mjs --plan <plan.md> [--unit "<label or number>"] [--scenarios-dir <dir>]
//                       [--adr-dir <dir>] [--json]
//
// --unit: the unit to check for readiness; default = the first unit not marked done.
// Exit 0 = no errors (warnings allowed), 1 = errors, 2 = usage / unreadable plan.
//
// A plan without `format: dark-factory-plan/1` in its front matter is a legacy plan:
// only the unit is resolved; format and readiness checks are skipped with a warning.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = { plan: null, unit: null, scenarios: null, adr: null, json: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--plan') opt.plan = args[++i];
  else if (a === '--unit') opt.unit = args[++i];
  else if (a === '--scenarios-dir') opt.scenarios = args[++i];
  else if (a === '--adr-dir') opt.adr = args[++i];
  else if (a === '--json') opt.json = true;
  else { console.error(`unknown argument: ${a}`); process.exit(2); }
}
if (!opt.plan) { console.error('usage: check-plan.mjs --plan <plan.md> [--unit <unit>] [--scenarios-dir <dir>] [--adr-dir <dir>] [--json]'); process.exit(2); }

let text;
try { text = readFileSync(opt.plan, 'utf8').replace(/\r\n/g, '\n'); }
catch (e) { console.error(`cannot read plan ${opt.plan}: ${e.message}`); process.exit(2); }

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

// ---- front matter (flat `key: value` lines are all the format uses)
const fm = {};
let body = text;
let lineOffset = 0; // line numbers in messages are lines of the whole file
const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n?/);
if (fmMatch) {
  for (const line of fmMatch[1].split('\n')) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*?)\s*(#.*)?$/);
    if (m) fm[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  body = text.slice(fmMatch[0].length);
  lineOffset = fmMatch[0].split('\n').length - 1;
}
const legacy = fm.format !== 'dark-factory-plan/1';
if (legacy) warn(`legacy plan: no "format: dark-factory-plan/1" front matter — format and readiness checks skipped`);

// ---- units
const DASH = '[—–-]';
const unitRe = new RegExp(`^##\\s+\\[([ xX])\\]\\s+(\\S+)\\s+(\\d+)\\s+${DASH}\\s+(.+?)\\s*$`);
const lines = body.split('\n');
const units = [];
let cur = null;
let section = null;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const n = i + lineOffset;
  const u = line.match(unitRe);
  if (u) {
    cur = {
      label: `${u[2]} ${u[3]}`, word: u[2], number: Number(u[3]), title: u[4],
      done: u[1] !== ' ', line: n + 1, kind: null, depends: [], goal: null,
      requires: [], tasks: [], scenarios: [], checks: [], doneWhen: []
    };
    units.push(cur);
    section = null;
    continue;
  }
  if (/^##\s/.test(line)) { cur = null; section = null; continue; } // a non-unit level-2 heading ends the unit
  if (!cur) continue;
  const h = line.match(/^###\s+(.+?)\s*$/);
  if (h) { section = h[1].toLowerCase(); continue; }
  const field = line.match(/^\*\*([^*]+?):\*\*\s*(.*)$/);
  if (field) {
    const key = field[1].toLowerCase();
    const val = field[2].trim();
    if (key === 'kind') cur.kind = val.toLowerCase();
    else if (key === 'goal') cur.goal = val;
    else if (key === 'depends on') cur.depends = val && !/^[—–-]$|^none$/i.test(val) ? val.split(/\s*,\s*/) : [];
    continue;
  }
  const item = line.match(/^\s*-\s+(?:\[([ xX])\]\s+)?(.+?)\s*$/);
  if (!item || !section) continue;
  const ticked = item[1] ? item[1] !== ' ' : null;
  const content = item[2];
  if (section === 'requires') cur.requires.push({ ticked, content, line: n + 1 });
  else if (section === 'tasks') cur.tasks.push({ ticked, content, line: n + 1 });
  else if (section === 'scenarios') cur.scenarios.push({ content, line: n + 1 });
  else if (section === 'checks') cur.checks.push({ content, line: n + 1 });
  else if (section === 'done when') cur.doneWhen.push({ ticked, content, line: n + 1 });
}

if (!units.length) err('no units found: unit headings look like "## [ ] Phase 1 — <title>"');

// ---- format checks
if (!legacy) {
  const seen = new Map();
  const taskIds = new Set();
  let prev = -1;
  units.forEach((unit, i) => {
    const at = `${unit.label} (line ${unit.line})`;
    if (seen.has(unit.number)) err(`${at}: unit number ${unit.number} used twice`);
    seen.set(unit.number, unit);
    if (unit.number <= prev) err(`${at}: unit numbers must ascend in file order`);
    prev = unit.number;
    if (fm.unit_kind && unit.word.toLowerCase() !== fm.unit_kind.toLowerCase()) {
      warn(`${at}: heading word "${unit.word}" differs from unit_kind "${fm.unit_kind}"`);
    }
    if (!['bootstrap', 'feature', 'operations'].includes(unit.kind)) err(`${at}: **Kind:** must be bootstrap, feature or operations`);
    if (unit.kind === 'bootstrap' && i !== 0) err(`${at}: a bootstrap unit must be the first unit`);
    if (!unit.goal) err(`${at}: missing **Goal:**`);
    if (!unit.tasks.length) err(`${at}: no tasks under "### Tasks"`);
    for (const t of unit.tasks) {
      const m = t.content.match(/^(\d+)\.(\d+)\s+\S/);
      if (!m || t.ticked === null) { err(`${at}: task on line ${t.line} must look like "- [ ] ${unit.number}.1 <text>"`); continue; }
      const id = `${m[1]}.${m[2]}`;
      if (Number(m[1]) !== unit.number) err(`${at}: task ${id} does not start with the unit number ${unit.number}`);
      if (taskIds.has(id)) err(`${at}: task id ${id} used twice`);
      taskIds.add(id);
    }
    if (!unit.doneWhen.length) err(`${at}: no items under "### Done when"`);
    for (const d of unit.depends) {
      const target = units.slice(0, i).find((x) => x.label.toLowerCase() === d.toLowerCase() || String(x.number) === d.replace(/\D/g, ''));
      if (!target) err(`${at}: depends on "${d}", which is not an earlier unit`);
    }
    for (const s of unit.scenarios) {
      const m = s.content.match(/^(S-\d+)\s*\((must|should)\)/);
      if (!m) { err(`${at}: scenario on line ${s.line} must look like "- S-01 (must)"`); continue; }
      if (opt.scenarios) checkScenario(m[1], unit, at);
    }
    for (const c of unit.checks) {
      if (!/^QC-\d+\b/.test(c.content)) err(`${at}: check on line ${c.line} must look like "- QC-01"`);
    }
  });
  checkReferences();
}

function checkScenario(id, unit, at) {
  if (!existsSync(opt.scenarios)) { warn(`scenarios dir ${opt.scenarios} does not exist`); opt.scenarios = null; return; }
  const file = readdirSync(opt.scenarios).find((f) => f.startsWith(`${id}-`) || f === `${id}.md`);
  if (!file) { err(`${at}: scenario ${id} has no file in ${opt.scenarios}`); return; }
  const s = readFileSync(join(opt.scenarios, file), 'utf8').replace(/\r\n/g, '\n');
  const u = s.match(/^unit:\s*["']?(.+?)["']?\s*(#.*)?$/m);
  if (!u || !u[1].trim()) warn(`${at}: scenario ${id} has no "unit:" — expected "${unit.label}"`);
  else if (u[1].trim().toLowerCase() !== unit.label.toLowerCase()) warn(`${at}: scenario ${id} says unit "${u[1].trim()}"`);
}

function checkReferences() {
  const base = dirname(resolve(opt.plan));
  const findUp = (p) => {
    if (!p) return null;
    for (let dir = base; ; dir = dirname(dir)) {
      if (existsSync(join(dir, p))) return join(dir, p);
      if (dirname(dir) === dir) return null;
    }
  };
  const specPath = findUp(fm.spec);
  if (fm.spec && !specPath) warn(`spec "${fm.spec}" from the front matter not found`);
  const spec = specPath ? readFileSync(specPath, 'utf8') : null;
  const adrDir = opt.adr || fm.adr_dir;
  const adrPath = adrDir ? (existsSync(adrDir) ? adrDir : findUp(adrDir)) : null;
  const adrFiles = adrPath ? readdirSync(adrPath) : null;
  if (adrDir && !adrPath) warn(`ADR directory "${adrDir}" not found`);
  for (const unit of units) {
    for (const t of unit.tasks) {
      if (spec) for (const ref of t.content.match(/\bF-\d+(?:\.\d+)?\b/g) || []) {
        if (!spec.includes(ref)) warn(`${unit.label}: task on line ${t.line} cites ${ref}, not found in the spec`);
      }
      if (adrFiles) for (const ref of t.content.match(/\bADR-?(\d+)\b/gi) || []) {
        const num = ref.match(/(\d+)/)[1];
        if (!adrFiles.some((f) => f.includes(num))) warn(`${unit.label}: task on line ${t.line} cites ${ref}, no file in ${adrDir}`);
      }
    }
  }
}

// ---- the target unit and its readiness
let target = null;
if (opt.unit) {
  const want = opt.unit.trim().toLowerCase();
  target = units.find((u) => u.label.toLowerCase() === want || String(u.number) === want.replace(/^\D+/, ''));
  if (!target) err(`unit "${opt.unit}" not found in the plan`);
} else {
  target = units.find((u) => !u.done) || null;
  if (units.length && !target) warn('every unit is marked done');
}

if (target && !legacy) {
  const at = target.label;
  if (target.done) warn(`${at} is already marked done`);
  for (const d of target.depends) {
    const dep = units.find((x) => x.label.toLowerCase() === d.toLowerCase() || String(x.number) === d.replace(/\D/g, ''));
    if (dep && !dep.done) err(`${at} depends on ${dep.label}, which is not done`);
  }
  for (const r of target.requires) {
    if (r.ticked !== true) { err(`${at} requires (not ticked by a human): ${r.content}`); continue; }
    const env = r.content.match(/^env:\s*([A-Za-z_][A-Za-z0-9_]*)/);
    if (env && !(env[1] in process.env)) err(`${at} requires env ${env[1]}, which is not set in this environment`);
  }
}

const result = {
  ok: errors.length === 0,
  format: legacy ? 'legacy' : fm.format,
  target_unit: target ? { label: target.label, number: target.number, kind: target.kind, title: target.title, done: target.done,
    scenarios: target.scenarios.map((s) => s.content), checks: target.checks.map((c) => c.content) } : null,
  units: units.map((u) => ({ label: u.label, kind: u.kind, done: u.done, tasks: u.tasks.length })),
  errors,
  warnings
};

if (opt.json) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  console.log(`plan: ${opt.plan} (${result.format}) — ${units.length} units, next: ${target ? target.label + ' — ' + target.title : 'none'}`);
  for (const e of errors) console.log(`ERROR  ${e}`);
  for (const w of warnings) console.log(`warn   ${w}`);
  console.log(result.ok ? 'READY' : `NOT READY (${errors.length} error${errors.length === 1 ? '' : 's'})`);
}
process.exit(result.ok ? 0 : 1);
