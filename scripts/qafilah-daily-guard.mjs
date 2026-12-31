#!/usr/bin/env node
'use strict';

/**
 * Idempotent importer & page-count verifier for Al-Qafilah issues.
 * Ensures:
 *  1) archive/qafilah/index.json has no duplicate issue numbers/files.
 *  2) archive/qafilah/issue-<NNN>.json has unique pages/images.
 *  3) D1 `sections` has UNIQUE INDEX idx_sections_unique(pub, issue_num, sort_order)
 *     and uses INSERT OR IGNORE so re-runs or concurrent tasks never duplicate rows.
 *  4) Post-import verification asserts D1 count & distinct images match JSON sections.length.
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_WRANGLER_CFG =
  '/Users/macdev/.gemini/antigravity/brain/75f4d4fa-9805-4f0a-a87d-755e664fe572/scratch/wrangler.jsonc';

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL';
  return "'" + String(v).replace(/'/g, "''") + "'";
}

function parseArgs(argv) {
  const out = { issue: null, remote: false, persistTo: null, wranglerConfig: DEFAULT_WRANGLER_CFG };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--issue' && argv[i + 1]) out.issue = Number(argv[++i]);
    else if (argv[i] === '--remote') out.remote = true;
    else if (argv[i] === '--persist-to' && argv[i + 1]) out.persistTo = argv[++i];
    else if (argv[i] === '--config' && argv[i + 1]) out.wranglerConfig = argv[++i];
  }
  return out;
}

function validateSourceJson(issueNum) {
  const indexPath = path.join(ROOT, 'archive/qafilah/index.json');
  const idx = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const issues = Array.isArray(idx.issues) ? idx.issues : [];

  const seenIssues = new Set();
  for (const it of issues) {
    if (seenIssues.has(it.issue)) {
      throw new Error(`Duplicate issue ${it.issue} in archive/qafilah/index.json`);
    }
    seenIssues.add(it.issue);
  }

  const targetNum = issueNum || (issues.length ? issues[issues.length - 1].issue : 0);
  const entry = issues.find(x => Number(x.issue) === Number(targetNum));
  if (!entry) throw new Error(`Issue ${targetNum} not found in archive/qafilah/index.json`);

  const issueFile = path.join(ROOT, entry.file);
  const data = JSON.parse(fs.readFileSync(issueFile, 'utf8'));
  const sections = Array.isArray(data.sections) ? data.sections : [];
  if (!sections.length) throw new Error(`Issue ${targetNum} has 0 sections in ${entry.file}`);

  const seenImages = new Set();
  for (const s of sections) {
    if (!s.image || seenImages.has(s.image)) {
      throw new Error(`Duplicate or missing image ${s.image} in ${entry.file}`);
    }
    seenImages.add(s.image);
  }

  return { entry, data, sections, issueNum: Number(targetNum) };
}

function buildIdempotentSql(issueNum, data, sections) {
  const lines = [
    'CREATE TABLE IF NOT EXISTS issues (pub TEXT NOT NULL, issue_num INTEGER NOT NULL, date TEXT, source TEXT, PRIMARY KEY (pub, issue_num));',
    'CREATE TABLE IF NOT EXISTS sections (id INTEGER PRIMARY KEY AUTOINCREMENT, pub TEXT NOT NULL, issue_num INTEGER NOT NULL, sort_order INTEGER NOT NULL, page INTEGER, title TEXT, text TEXT, x REAL, y REAL, width REAL, image TEXT, highlight TEXT);',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_sections_unique ON sections(pub, issue_num, sort_order);',
    `INSERT OR IGNORE INTO issues (pub, issue_num, date, source) VALUES ('qafilah', ${issueNum}, ${sqlStr(data.date || '')}, ${sqlStr(data.source || '')});`
  ];

  sections.forEach((s, idx) => {
    lines.push(
      `INSERT OR IGNORE INTO sections (pub, issue_num, sort_order, page, title, text, x, y, width, image, highlight) VALUES ('qafilah', ${issueNum}, ${idx}, ${s.page == null ? 'NULL' : Number(s.page)}, ${sqlStr(s.title || '')}, ${sqlStr(s.text || '')}, ${Number(s.x || 0)}, ${Number(s.y || 0)}, ${Number(s.width || 0)}, ${sqlStr(s.image)}, ${s.highlight ? sqlStr(JSON.stringify(s.highlight)) : 'NULL'});`
    );
  });

  return lines.join('\n');
}

function runD1Command(sql, opts) {
  const args = ['--yes', 'wrangler', 'd1', 'execute', 'waraq-db', '--json', '--config', opts.wranglerConfig];
  if (opts.remote) args.push('--remote');
  else if (opts.persistTo) args.push('--local', '--persist-to', opts.persistTo);
  args.push('--command', sql);

  const raw = execFileSync('npx', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(raw);
}

function verifyD1Counts(issueNum, expectedCount, opts) {
  const verifySql = `SELECT COUNT(*) AS cnt, COUNT(DISTINCT image) AS uniq_img FROM sections WHERE pub='qafilah' AND issue_num=${issueNum};`;
  const parsed = runD1Command(verifySql, opts);
  const row = parsed?.[0]?.results?.[0];
  if (!row) throw new Error('Verification query returned no result');
  if (Number(row.cnt) !== expectedCount || Number(row.uniq_img) !== expectedCount) {
    throw new Error(
      `Page count mismatch for qafilah issue ${issueNum}: expected=${expectedCount}, db_cnt=${row.cnt}, db_uniq_img=${row.uniq_img}`
    );
  }
  return row;
}

function main() {
  const opts = parseArgs(process.argv);
  const { issueNum, data, sections } = validateSourceJson(opts.issue);
  const sql = buildIdempotentSql(issueNum, data, sections);
  runD1Command(sql, opts);
  const verified = verifyD1Counts(issueNum, sections.length, opts);
  console.log(
    JSON.stringify({
      ok: true,
      issue: issueNum,
      expectedPages: sections.length,
      dbCount: Number(verified.cnt),
      dbUniqueImages: Number(verified.uniq_img)
    })
  );
}

main();
