#!/usr/bin/env node
/**
 * Formats or checks only the files changed against a base ref and the files that
 * are new in the working tree. A mass reformat of legacy files is never performed.
 *
 * Base ref resolution order:
 *   1. FORMAT_BASE environment variable;
 *   2. CI event base SHA (GitHub Actions event payload: pull_request.base.sha or before);
 *   3. local fallback: `main`.
 *
 * In CI an unresolvable base ref is a hard failure. Locally the same applies, so a
 * broken base never turns the gate into a silent pass.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECK_MODE = process.argv.includes('--check');
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(SCRIPT_DIR);
const LOCAL_FALLBACK_BASE = 'main';
const CHUNK_SIZE = 50;

const SUPPORTED_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.cts',
  '.html',
  '.js',
  '.json',
  '.json5',
  '.jsonc',
  '.jsx',
  '.less',
  '.md',
  '.mdx',
  '.mjs',
  '.mts',
  '.scss',
  '.sass',
  '.ts',
  '.tsx',
  '.yaml',
  '.yml',
]);

function fail(message) {
  console.error(`[format-changed] ${message}`);
  process.exit(1);
}

function isCi() {
  return process.env.CI === 'true' || process.env.CI === '1' || Boolean(process.env.GITHUB_ACTIONS);
}

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function tryGit(args) {
  try {
    return git(args);
  } catch {
    return null;
  }
}

function readCiEventBase() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !existsSync(eventPath)) {
    return null;
  }

  try {
    const event = JSON.parse(readFileSync(eventPath, 'utf8'));
    return event?.pull_request?.base?.sha ?? event?.before ?? null;
  } catch {
    return null;
  }
}

function resolveBaseRef() {
  const explicit = process.env.FORMAT_BASE?.trim();
  if (explicit) {
    return explicit;
  }

  const eventBase = readCiEventBase();
  if (eventBase) {
    return eventBase;
  }

  if (isCi()) {
    fail(
      'cannot resolve a CI base ref: set FORMAT_BASE or provide GITHUB_EVENT_PATH with a base SHA.',
    );
  }

  return LOCAL_FALLBACK_BASE;
}

function resolveMergeBase(baseRef) {
  const commit =
    tryGit(['rev-parse', '--verify', '--quiet', `${baseRef}^{commit}`]) ??
    tryGit(['rev-parse', '--verify', '--quiet', baseRef]);

  if (!commit) {
    fail(
      `cannot resolve base ref "${baseRef}". Set FORMAT_BASE to a valid ref or fetch the base branch.`,
    );
  }

  const mergeBase = tryGit(['merge-base', commit, 'HEAD']);
  if (!mergeBase) {
    fail(`cannot compute merge-base for "${baseRef}" and HEAD.`);
  }

  return mergeBase;
}

function splitLines(output) {
  if (!output) {
    return [];
  }

  return output
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
}

function collectChangedFiles(mergeBase) {
  const tracked = splitLines(
    tryGit(['diff', '--name-only', '--diff-filter=ACMR', mergeBase, '--']) ?? '',
  );

  const untracked = isCi()
    ? []
    : splitLines(tryGit(['ls-files', '--others', '--exclude-standard']) ?? '');

  return [...new Set([...tracked, ...untracked])];
}

function resolvePrettierBin() {
  const require = createRequire(import.meta.url);
  let mainPath;

  try {
    mainPath = require.resolve('prettier');
  } catch {
    fail('prettier is not installed. Run "npm ci" before formatting.');
  }

  const binPath = join(dirname(mainPath), 'bin', 'prettier.cjs');
  if (!existsSync(binPath)) {
    fail(`cannot find the prettier CLI next to "${mainPath}".`);
  }

  return binPath;
}

function runPrettier(prettierBin, files) {
  const modeArgs = CHECK_MODE ? ['--check'] : ['--write'];

  for (let index = 0; index < files.length; index += CHUNK_SIZE) {
    const chunk = files.slice(index, index + CHUNK_SIZE);
    const result = spawnSync(
      process.execPath,
      [prettierBin, ...modeArgs, '--ignore-unknown', ...chunk],
      {
        cwd: ROOT,
        stdio: 'inherit',
      },
    );

    if (result.error) {
      fail(`prettier failed to start: ${result.error.message}`);
    }

    if (result.status !== 0) {
      process.exit(result.status ?? 1);
    }
  }
}

const baseRef = resolveBaseRef();
const mergeBase = resolveMergeBase(baseRef);
const changedFiles = collectChangedFiles(mergeBase);
const targets = changedFiles.filter((file) => {
  if (!existsSync(join(ROOT, file))) {
    return false;
  }

  return SUPPORTED_EXTENSIONS.has(extname(file).toLowerCase());
});

console.log(
  `[format-changed] base "${baseRef}", merge-base ${mergeBase}, ${targets.length} changed file(s) to ${
    CHECK_MODE ? 'check' : 'format'
  }.`,
);

if (targets.length === 0) {
  console.log('[format-changed] No changed files to process (0 files). Nothing to do.');
  process.exit(0);
}

runPrettier(resolvePrettierBin(), targets);
