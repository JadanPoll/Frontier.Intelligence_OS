#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHELL_PATH = path.join(__dirname, 'Shell.js');
const OUT_FILE = 'Userscript.Frontier_OS.user.js';
const OUT_PATH = path.join(ROOT, OUT_FILE);
const RAW_BASE = 'https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/';
const CHECK_ONLY = process.argv.includes('--check');

function isGlobalPattern(pat) {
  return pat === '<all_urls>' || /^(\*|https?):\/\/\*\/\*$/i.test(pat.trim());
}

function parseUserscriptHeader(content, file) {
  const blockMatch = /\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/.exec(content);
  if (!blockMatch) return null;

  const meta = {
    name: file,
    version: '0.0.0',
    description: '',
    matches: [],
    excludes: [],
    noframes: false
  };

  for (const line of blockMatch[1].split(/\r?\n/)) {
    const m = /^\/\/\s*@(\S+)\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    const [, key, val] = m;
    if (key === 'name' && val) meta.name = val.trim();
    else if (key === 'version' && val) meta.version = val.trim();
    else if (key === 'description' && val) meta.description = val.trim();
    else if ((key === 'match' || key === 'include') && val) meta.matches.push(val.trim());
    else if (key === 'exclude' && val) meta.excludes.push(val.trim());
    else if (key === 'noframes') meta.noframes = true;
  }

  const id = file.replace(/^Userscript\./, '').replace(/\.user\.js$/, '');
  const shortName = id.replace(/_/g, ' ');
  const scope = meta.matches.length > 0 && meta.matches.every(isGlobalPattern) ? 'global' : 'site';

  return {
    id,
    shortName,
    file,
    name: meta.name,
    version: meta.version,
    description: meta.description,
    matches: meta.matches,
    excludes: meta.excludes,
    noframes: meta.noframes,
    scope,
    rawUrl: RAW_BASE + file
  };
}

function build() {
  const files = fs.readdirSync(ROOT)
    .filter(f => /^Userscript\..+\.user\.js$/.test(f) && f !== OUT_FILE)
    .sort((a, b) => a.localeCompare(b));

  const manifest = [];
  for (const file of files) {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const parsed = parseUserscriptHeader(content, file);
    if (!parsed) {
      console.warn(`Skipping ${file}: missing ==UserScript== header`);
      continue;
    }
    manifest.push(parsed);
  }

  const shell = fs.readFileSync(SHELL_PATH, 'utf8');
  const marker = '/*__FRONTIER_MANIFEST__*/[]';
  if (!shell.includes(marker)) {
    throw new Error(`Missing manifest marker in ${SHELL_PATH}`);
  }

  const output = shell.replace(marker, JSON.stringify(manifest, null, 2));

  if (CHECK_ONLY) {
    if (!fs.existsSync(OUT_PATH)) {
      console.error(`${OUT_FILE} is missing. Run: node Frontier-OS/Build.cjs`);
      process.exit(1);
    }
    const existing = fs.readFileSync(OUT_PATH, 'utf8');
    if (existing !== output) {
      console.error(`${OUT_FILE} is out of date. Run: node Frontier-OS/Build.cjs`);
      process.exit(1);
    }
    console.log(`${OUT_FILE} is up to date (${manifest.length} widgets indexed).`);
    return;
  }

  fs.writeFileSync(OUT_PATH, output, 'utf8');
  const siteCount = manifest.filter(w => w.scope === 'site').length;
  const globalCount = manifest.filter(w => w.scope === 'global').length;
  console.log(`Built ${OUT_FILE}: ${manifest.length} widgets (${siteCount} site-specific, ${globalCount} global).`);
}

build();
