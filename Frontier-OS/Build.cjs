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
    requires: [],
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
    else if (key === 'require' && val) meta.requires.push(val.trim());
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
    requires: meta.requires,
    noframes: meta.noframes,
    scope,
    rawUrl: RAW_BASE + file
  };
}

function resolveLocalRequire(url) {
  const m = /^https:\/\/raw\.githubusercontent\.com\/JadanPoll\/Frontier\.Intelligence_OS\/[^/]+\/(.+)$/.exec(url);
  if (!m) return null;
  const rel = m[1];
  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT + path.sep)) return null;
  if (fs.existsSync(full) && fs.statSync(full).isFile()) return rel;
  return null;
}

function build() {
  const files = fs.readdirSync(ROOT)
    .filter(f => /^Userscript\..+\.user\.js$/.test(f) && f !== OUT_FILE)
    .sort((a, b) => a.localeCompare(b));

  const manifest = [];
  const bundledParts = [];
  const requireMap = new Map(); // relPath -> source code
  for (const file of files) {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const parsed = parseUserscriptHeader(content, file);
    if (!parsed) {
      console.warn(`Skipping ${file}: missing ==UserScript== header`);
      continue;
    }
    const localRequires = [];
    for (const reqUrl of parsed.requires) {
      const rel = resolveLocalRequire(reqUrl);
      if (rel) {
        localRequires.push(rel);
        if (!requireMap.has(rel)) {
          requireMap.set(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
        }
      }
    }
    parsed.localRequires = localRequires;
    delete parsed.requires;
    manifest.push(parsed);
    const body = content.replace(/^[\s\S]*?\/\/\s*==\/UserScript==\s*/, '');
    bundledParts.push(`  ${JSON.stringify(parsed.id)}: function() {\n${body}\n  }`);
  }

  const shell = fs.readFileSync(SHELL_PATH, 'utf8');
  const manifestMarker = '/*__FRONTIER_MANIFEST__*/[]';
  const bundledMarker = '/*__FRONTIER_BUNDLED__*/{}';
  const requiresMarker = '/*__FRONTIER_REQUIRES__*/{}';
  if (!shell.includes(manifestMarker)) {
    throw new Error(`Missing manifest marker in ${SHELL_PATH}`);
  }
  if (!shell.includes(bundledMarker)) {
    throw new Error(`Missing bundled marker in ${SHELL_PATH}`);
  }
  if (!shell.includes(requiresMarker)) {
    throw new Error(`Missing requires marker in ${SHELL_PATH}`);
  }

  const bundledBlock = '{\n' + bundledParts.join(',\n') + '\n}';
  const requiresBlock = '{\n' + [...requireMap.entries()].map(([rel, src]) =>
    `  ${JSON.stringify(rel)}: function() {\n${src}\n  }`
  ).join(',\n') + '\n}';
  const output = shell
    .replace(manifestMarker, JSON.stringify(manifest, null, 2))
    .replace(requiresMarker, () => requiresBlock)
    .replace(bundledMarker, () => bundledBlock);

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
    console.log(`${OUT_FILE} is up to date (${manifest.length} widgets bundled).`);
    return;
  }

  fs.writeFileSync(OUT_PATH, output, 'utf8');
  const siteCount = manifest.filter(w => w.scope === 'site').length;
  const globalCount = manifest.filter(w => w.scope === 'global').length;
  const kb = Math.round(Buffer.byteLength(output, 'utf8') / 1024);
  console.log(`Built ${OUT_FILE}: ${manifest.length} widgets (${siteCount} site-specific, ${globalCount} global, ${kb} KB zero-CSP bundle).`);
}

build();
