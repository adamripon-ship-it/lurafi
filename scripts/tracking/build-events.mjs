#!/usr/bin/env node
// Generates the event list embedded in assets/kevin-analytics.js from docs/tracking/events.json,
// so the list is written by hand only once.
//   node scripts/tracking/build-events.mjs          rewrite the embedded list
//   node scripts/tracking/build-events.mjs --check  exit 1 when the two have drifted
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const EVENTS_JSON = join(root, 'docs', 'tracking', 'events.json');
export const MODULE_JS = join(root, 'assets', 'kevin-analytics.js');
const BEGIN = '/* EVENTS:BEGIN';
const END = '/* EVENTS:END */';

export function compactList(json) {
  const out = {};
  const seen = new Set();
  for (const e of json.events) {
    if (!/^kevin_[a-z0-9_]+$/.test(e.name)) throw new Error(`bad event name ${e.name}`);
    if (seen.has(e.name)) throw new Error(`duplicate event ${e.name}`);
    if (!e.ga4_name || e.ga4_name.length > 40) throw new Error(`bad ga4_name for ${e.name}`);
    seen.add(e.name);
    const item = { f: Object.keys(e.fields || {}) };
    if (e.legacy_option) item.o = e.legacy_option;
    if (e.declarative) item.d = 1;
    out[e.name] = item;
  }
  return out;
}

export function embeddedLine(json) {
  return `  var EVENTS = ${JSON.stringify(compactList(json))};`;
}

export function readEmbedded(source) {
  const start = source.indexOf(BEGIN);
  const end = source.indexOf(END);
  if (start === -1 || end === -1 || end < start) throw new Error('EVENTS markers not found in kevin-analytics.js');
  const block = source.slice(source.indexOf('\n', start) + 1, end);
  const m = block.match(/var EVENTS = (\{.*\});/s);
  if (!m) throw new Error('embedded EVENTS object not found');
  return JSON.parse(m[1]);
}

export function inSync() {
  const json = JSON.parse(readFileSync(EVENTS_JSON, 'utf8'));
  const embedded = readEmbedded(readFileSync(MODULE_JS, 'utf8'));
  return JSON.stringify(embedded) === JSON.stringify(compactList(json));
}

function rewrite() {
  const json = JSON.parse(readFileSync(EVENTS_JSON, 'utf8'));
  const source = readFileSync(MODULE_JS, 'utf8');
  const start = source.indexOf(BEGIN);
  const lineEnd = source.indexOf('\n', start) + 1;
  const end = source.indexOf(END);
  const indent = source.slice(source.lastIndexOf('\n', end) + 1, end);
  const next = source.slice(0, lineEnd) + embeddedLine(json) + '\n' + indent + source.slice(end);
  writeFileSync(MODULE_JS, next);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    if (!inSync()) {
      console.error('kevin-analytics.js event list differs from docs/tracking/events.json: run node scripts/tracking/build-events.mjs');
      process.exit(1);
    }
    console.log('event list in sync');
  } else {
    rewrite();
    console.log('kevin-analytics.js event list rebuilt from docs/tracking/events.json');
  }
}
