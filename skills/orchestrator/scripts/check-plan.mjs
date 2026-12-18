#!/usr/bin/env node
// Validates the factory's internal plan (factory-plan/1 JSON, templates/factory-plan.md)
// and checks that one unit is ready to run. The human's plan can be in any form; the
// plan-intake agent converts it, and from then on everything an unattended run must decide
// the same way every time — the next unit, its readiness, what is done — is decided here.
// Rules, not judgement. No dependencies: Node built-ins only. Paths in the plan are
// relative to the current directory (run it from the repository root).
//
// Usage:
//   node check-plan.mjs --plan <plan.json> [--unit "<label or number>"] [--source <human plan>]
//                       [--adr-dir <dir>] [--validate] [--json]
//   node check-plan.mjs --plan <plan.json> --stamp --source <human plan>
//   node check-plan.mjs --plan <plan.json> --mark-done "<unit>" --run <run_id>
//
// --validate   structure only (what plan-intake runs on its own output); no readiness
// --unit       the unit to check for readiness; default = the first unit not done
// --source     the human's plan: report `stale` when it changed since it was read
// --stamp      record the source's SHA-256 and the time in the plan, then validate
// --mark-done  mark a unit done by a factory run, then validate
// Exit 0 = ok (warnings allowed), 1 = errors or blockers, 2 = usage / unreadable plan.
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';

const FORMAT = 'factory-plan/1';
const USAGE = 'usage: check-plan.mjs --plan <plan.json> [--unit <unit>] [--source <plan>] [--adr-dir <dir>] [--validate] [--json]\n' +
  '       check-plan.mjs --plan <plan.json> --stamp --source <plan>\n' +
  '       check-plan.mjs --plan <plan.json> --mark-done <unit> --run <run_id>';

const args = process.argv.slice(2);
const opt = { plan: null, unit: null, source: null, adr: null, validate: false, json: false, stamp: false, markDone: null, run: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const val = () => { if (i + 1 >= args.length) usage(`${a} needs a value`); return args[++i]; };
  if (a === '--plan') opt.plan = val();
  else if (a === '--unit') opt.unit = val();
  else if (a === '--source') opt.source = val();
  else if (a === '--adr-dir') opt.adr = val();
  else if (a === '--validate') opt.validate = true;
  else if (a === '--json') opt.json = true;
  else if (a === '--stamp') opt.stamp = true;
  else if (a === '--mark-done') opt.markDone = val();
  else if (a === '--run') opt.run = val();
  else usage(`unknown argument: ${a}`);
}
if (!opt.plan) usage('--plan is required');
if (opt.stamp && !opt.source) usage('--stamp needs --source');
if (opt.markDone && !opt.run) usage('--mark-done needs --run');

function usage(msg) { console.error(`${msg}\n${USAGE}`); process.exit(2); }

let plan;
try { plan = JSON.parse(readFileSync(opt.plan, 'utf8')); }
catch (e) { console.error(`cannot read plan ${opt.plan}: ${e.message}`); process.exit(2); }
if (!plan || typeof plan !== 'object' || Array.isArray(plan)) { console.error(`${opt.plan}: not a JSON object`); process.exit(2); }

const errors = [];   // the file is malformed: plan-intake (or whoever wrote it) must fix it
const blockers = []; // the plan is well-formed but the unit can't run yet: mostly the human's
const warnings = [];
const err = (m) => errors.push(m);

// Line endings don't count: git on Windows (core.autocrlf) rewrites them on checkout, and that
// is not a change to the plan.
const sha256 = (file) => createHash('sha256').update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const units = Array.isArray(plan.units) ? plan.units : [];
const registry = Array.isArray(plan.scenarios) ? plan.scenarios : [];
const topOpen = Array.isArray(plan.open) ? plan.open : [];

function findUnit(want) {
  const w = String(want).trim().toLowerCase();
  const byLabel = units.filter((u) => String(u.label || '').toLowerCase() === w);
  if (byLabel.length === 1) return byLabel[0];
  const num = w.match(/\d+/)?.[0];
  if (num) {
    const byNum = units.filter((u) => (String(u.label || '').match(/\d+/) || [])[0] === num);
    if (byNum.length === 1) return byNum[0];
  }
  const byTitle = units.filter((u) => String(u.title || '').toLowerCase() === w);
  if (byTitle.length === 1) return byTitle[0];
  const bySuffix = units.filter((u) => String(u.label || '').toLowerCase().endsWith(` ${w}`));
  return bySuffix.length === 1 ? bySuffix[0] : null;
}

function save() {
  const tmp = `${opt.plan}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(plan, null, 2) + '\n', 'utf8');
  renameSync(tmp, opt.plan);
}

// ---- writes (then fall through to validation)
if (opt.stamp) {
  if (!existsSync(opt.source)) { console.error(`source plan ${opt.source} not found`); process.exit(2); }
  plan.source = { ...(plan.source || {}), path: plan.source?.path || opt.source, sha256: sha256(opt.source), read_at: new Date().toISOString() };
  save();
}
if (opt.markDone) {
  const u = findUnit(opt.markDone);
  if (!u) { console.error(`unit "${opt.markDone}" not found in ${opt.plan}`); process.exit(2); }
  u.done = true;
  u.done_by = opt.run;
  save();
}

// ---- structure
if (plan.format !== FORMAT) err(`format must be "${FORMAT}"`);
if (!plan.source || !isStr(plan.source.path)) err('source.path (the human\'s plan) is missing');
if (!Array.isArray(plan.units)) err('units must be an array');
if (plan.scenarios !== undefined && !Array.isArray(plan.scenarios)) err('scenarios must be an array');
if (plan.open !== undefined && !Array.isArray(plan.open)) err('open must be an array');
if (!units.length && !topOpen.length) err('no units, and no open question saying why');

const scenarioIds = new Set();
registry.forEach((s, i) => {
  const at = `scenarios[${i}]${isStr(s?.id) ? ` (${s.id})` : ''}`;
  if (!isStr(s?.id)) { err(`${at}: id missing`); return; }
  if (scenarioIds.has(s.id)) err(`${at}: id used twice`);
  scenarioIds.add(s.id);
  if (!isStr(s.path)) err(`${at}: path (the scenario file) missing`);
  if (s.persona != null && !isStr(s.persona)) err(`${at}: persona must be a file path or null`);
  if (!['must', 'should'].includes(s.priority)) err(`${at}: priority must be must or should`);
  if (!['browser', 'http'].includes(s.driver)) err(`${at}: driver must be browser or http`);
  if (s.max_steps != null && !(Number.isInteger(s.max_steps) && s.max_steps > 0)) err(`${at}: max_steps must be a positive integer`);
});

function checkOpen(list, at) {
  if (list === undefined) return;
  if (!Array.isArray(list)) { err(`${at}: open must be an array`); return; }
  list.forEach((o, i) => { if (!isStr(o?.question)) err(`${at}: open[${i}] has no question`); });
}
checkOpen(plan.open, 'plan');

const labels = new Set();
const taskIds = new Set();
units.forEach((u, i) => {
  const at = `units[${i}]${isStr(u?.label) ? ` (${u.label})` : ''}`;
  if (!u || typeof u !== 'object') { err(`${at}: not an object`); return; }
  if (!isStr(u.label)) err(`${at}: label missing`);
  else if (labels.has(u.label.toLowerCase())) err(`${at}: label used twice`);
  else labels.add(u.label.toLowerCase());
  if (typeof u.title !== 'string') err(`${at}: title missing`);
  if (!['bootstrap', 'feature', 'operations'].includes(u.kind)) err(`${at}: kind must be bootstrap, feature or operations`);
  if (u.kind === 'bootstrap' && i !== 0) err(`${at}: a bootstrap unit must be the first unit`);
  if (!isStr(u.source)) err(`${at}: source (where in the human's plan) missing`);
  if (!isStr(u.goal)) err(`${at}: goal missing`);
  if (typeof u.done !== 'boolean') err(`${at}: done must be true or false`);
  else if (u.done && !isStr(u.done_by)) err(`${at}: done without done_by ("source" or a run id)`);

  if (!Array.isArray(u.depends_on)) err(`${at}: depends_on must be an array`);
  else for (const d of u.depends_on) {
    const j = units.findIndex((x) => String(x?.label || '').toLowerCase() === String(d).toLowerCase());
    if (j < 0 || j >= i) err(`${at}: depends on "${d}", which is not an earlier unit`);
  }

  if (!Array.isArray(u.requires)) err(`${at}: requires must be an array`);
  else u.requires.forEach((r, k) => {
    const rat = `${at} requires[${k}]`;
    if (!['env', 'account', 'decision', 'other'].includes(r?.kind)) err(`${rat}: kind must be env, account, decision or other`);
    if (!isStr(r?.text)) err(`${rat}: text missing`);
    if (typeof r?.satisfied !== 'boolean') err(`${rat}: satisfied must be true or false`);
    if (r?.kind === 'env' && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(String(r.name || ''))) err(`${rat}: env item needs name, an environment variable name`);
  });

  if (!Array.isArray(u.tasks) || !u.tasks.length) err(`${at}: no tasks`);
  else u.tasks.forEach((t, k) => {
    const tat = `${at} tasks[${k}]`;
    if (!isStr(t?.id) || /\s/.test(t.id)) err(`${tat}: id missing or contains spaces`);
    else if (taskIds.has(t.id)) err(`${tat}: task id ${t.id} used twice`);
    else taskIds.add(t.id);
    if (!isStr(t?.text)) err(`${tat}: text missing`);
    if (!isStr(t?.source)) err(`${tat}: source missing`);
    if (t?.refs !== undefined && !Array.isArray(t.refs)) err(`${tat}: refs must be an array`);
  });

  if (!Array.isArray(u.scenarios)) err(`${at}: scenarios must be an array`);
  else for (const s of u.scenarios) if (!scenarioIds.has(s)) err(`${at}: scenario ${s} is not in the top-level scenarios list`);
  if (!Array.isArray(u.checks)) err(`${at}: checks must be an array`);

  if (!Array.isArray(u.done_when) || !u.done_when.length) err(`${at}: done_when needs at least one item`);
  else u.done_when.forEach((d, k) => {
    if (!isStr(d?.text) || typeof d?.manual !== 'boolean') err(`${at} done_when[${k}]: needs text and manual (true or false)`);
  });

  if (u.derived !== undefined && !Array.isArray(u.derived)) err(`${at}: derived must be an array`);
  checkOpen(u.open, at);
});

const attached = new Set(units.flatMap((u) => (Array.isArray(u?.scenarios) ? u.scenarios : [])));
for (const id of scenarioIds) if (!attached.has(id)) warnings.push(`scenario ${id} is not attached to any unit — it never runs in acceptance`);

// ---- staleness
let stale = null;
let currentSha = null;
if (opt.source) {
  if (!existsSync(opt.source)) err(`source plan ${opt.source} not found`);
  else {
    currentSha = sha256(opt.source);
    stale = plan.source?.sha256 !== currentSha;
  }
}

// ---- readiness
let target = null;
if (opt.unit) {
  target = findUnit(opt.unit);
  if (!target) blockers.push(`unit "${opt.unit}" not found in the plan`);
} else {
  target = units.find((u) => u && !u.done) || null;
  if (units.length && !target) warnings.push('every unit is done');
}

if (!opt.validate) {
  if (stale) blockers.push(`the plan ${opt.source} changed since it was read (${plan.source?.read_at || 'never stamped'}): read it again (plan-intake, or /dark-factory:read-plan)`);
  for (const o of topOpen) blockers.push(`open question about the whole plan: ${o.question}${o.source ? ` (${o.source})` : ''}`);
  if (target && !errors.length) {
    const at = target.label;
    if (target.done) warnings.push(`${at} is already done (${target.done_by})`);
    for (const d of target.depends_on) {
      const dep = units.find((x) => x.label.toLowerCase() === String(d).toLowerCase());
      if (dep && !dep.done) blockers.push(`${at} depends on ${dep.label}, which is not done`);
    }
    for (const r of target.requires) {
      if (!r.satisfied) { blockers.push(`${at} requires (not marked in place in the plan): ${r.kind}: ${r.name ? r.name + ' — ' : ''}${r.text}`); continue; }
      if (r.kind === 'env' && !(r.name in process.env)) blockers.push(`${at} requires env ${r.name}, which is not set in this environment`);
    }
    for (const o of target.open || []) blockers.push(`${at}: open question: ${o.question}${o.source ? ` (${o.source})` : ''}`);
    for (const id of target.scenarios) {
      const s = registry.find((x) => x.id === id);
      if (!existsSync(s.path)) blockers.push(`${at}: scenario ${id} file ${s.path} not found`);
      if (s.persona && !existsSync(s.persona)) blockers.push(`${at}: scenario ${id} persona ${s.persona} not found`);
    }
  }
  if (!errors.length) checkReferences();
}

function checkReferences() {
  const spec = isStr(plan.spec) && existsSync(plan.spec) ? readFileSync(plan.spec, 'utf8') : null;
  if (isStr(plan.spec) && !spec) warnings.push(`spec "${plan.spec}" not found`);
  const adrDir = opt.adr || plan.adr_dir;
  const adrFiles = isStr(adrDir) && existsSync(adrDir) ? readdirSync(adrDir) : null;
  if (isStr(adrDir) && !adrFiles) warnings.push(`ADR directory "${adrDir}" not found`);
  for (const u of units) for (const t of u.tasks) for (const ref of t.refs || []) {
    const adr = String(ref).match(/^ADR-?(\d+)$/i);
    if (adr) { if (adrFiles && !adrFiles.some((f) => f.includes(adr[1]))) warnings.push(`${u.label}: task ${t.id} cites ${ref}, no file in ${adrDir}`); }
    else if (/^F-\d+/.test(ref) && spec && !spec.includes(ref)) warnings.push(`${u.label}: task ${t.id} cites ${ref}, not found in the spec`);
  }
}

const scenarioOut = (id) => {
  const s = registry.find((x) => x.id === id);
  return s ? { id: s.id, title: s.title || '', path: s.path, persona: s.persona ?? null, priority: s.priority, driver: s.driver, max_steps: s.max_steps ?? 25 } : { id };
};

const result = {
  ok: errors.length === 0 && (opt.validate || blockers.length === 0),
  format: plan.format ?? null,
  stale,
  source: { path: plan.source?.path ?? null, read_at: plan.source?.read_at ?? null, sha256: plan.source?.sha256 ?? null, current_sha256: currentSha },
  target_unit: target && !errors.length ? {
    label: target.label, title: target.title, kind: target.kind, done: target.done, goal: target.goal,
    tasks: target.tasks.map((t) => t.id), scenarios: target.scenarios.map(scenarioOut), checks: target.checks,
    manual: target.done_when.filter((d) => d.manual).map((d) => d.text)
  } : null,
  units: errors.length ? [] : units.map((u) => ({
    label: u.label, kind: u.kind, done: u.done, done_by: u.done_by ?? null, tasks: u.tasks.length,
    scenarios: u.scenarios, checks: u.checks, derived: (u.derived || []).length, open: (u.open || []).length
  })),
  scenarios: registry.map((s) => scenarioOut(s.id)),
  errors,
  blockers: opt.validate ? [] : blockers,
  warnings
};

if (opt.json) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  const next = result.target_unit ? `${result.target_unit.label} — ${result.target_unit.title}` : 'none';
  console.log(`plan: ${opt.plan} (read from ${result.source.path ?? '?'}${stale ? ', STALE' : ''}) — ${units.length} units, next: ${next}`);
  for (const e of errors) console.log(`ERROR    ${e}`);
  for (const b of result.blockers) console.log(`BLOCKER  ${b}`);
  for (const w of warnings) console.log(`warn     ${w}`);
  console.log(result.ok ? (opt.validate ? 'VALID' : 'READY') : opt.validate ? `INVALID (${errors.length} error(s))` : `NOT READY (${errors.length} error(s), ${result.blockers.length} blocker(s))`);
}
process.exit(result.ok ? 0 : 1);
