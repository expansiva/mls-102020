// Redirects /_<project>_/ imports to the disk copy and replaces auraNavigate.
// The real navigate loads the shell and a browser; the runner only records the href.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const AURA_SPECIFIER = '/_102033_/l2/shared/layout/auraNavigate.js';
const AURA_URL = 'shared-runner:auraNavigate';
function diskCandidate(specifier) {
  const disk = process.env.SHARED_RUNNER_DISK;
  const project = process.env.SHARED_RUNNER_PROJECT || '102047';
  const prefix = `/_${project}_/`;
  if (!disk || !specifier.startsWith(prefix)) return null;
  const rel = specifier.slice(prefix.length);
  const candidates = [path.join(disk, rel)];
  if (rel.endsWith('.js')) candidates.unshift(path.join(disk, rel.slice(0, -3) + '.ts'));
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function diskFile(specifier) {
  const found = diskCandidate(specifier);
  return found ? pathToFileURL(found).href : null;
}

function isBare(specifier) {
  return !specifier.startsWith('.') && !specifier.startsWith('/') && !specifier.includes(':');
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === AURA_SPECIFIER) {
    return { url: AURA_URL, shortCircuit: true };
  }
  const mapped = diskFile(specifier);
  if (mapped) return { url: mapped, shortCircuit: true };
  const base = process.env.SHARED_RUNNER_BASE;
  if (base && isBare(specifier)) {
    return nextResolve(specifier, { ...context, parentURL: pathToFileURL(path.join(base, 'package.json')).href });
  }
  return nextResolve(specifier, context);
}

function realDir(dir) {
  try {
    return fs.realpathSync(dir);
  } catch (error) {
    console.error('[sharedRunner] disk root is not readable', error);
    return path.resolve(dir);
  }
}

function isUnderDisk(file) {
  const disk = process.env.SHARED_RUNNER_DISK;
  if (!disk) return false;
  const rel = path.relative(realDir(disk), file);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function diskTsFile(url) {
  if (!url.startsWith('file:')) return null;
  let file;
  try {
    file = fileURLToPath(url);
  } catch (error) {
    console.error('[sharedRunner] disk url is not a file', error);
    return null;
  }
  if (!file.endsWith('.ts') || file.endsWith('.d.ts')) return null;
  try {
    file = fs.realpathSync(file);
  } catch (error) {
    console.error('[sharedRunner] disk file is not readable', error);
    return null;
  }
  return isUnderDisk(file) ? file : null;
}

// tsx skips experimentalDecorators for a file outside the repo include.
// The copy lives in /tmp, so Lit field decorators must be compiled here.
function compileDiskTs(file, moduleKind) {
  const source = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: moduleKind,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      esModuleInterop: true,
    },
    reportDiagnostics: true,
  });
  const errors = (out.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error);
  if (errors.length > 0) {
    const text = errors.map((item) => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('; ');
    throw new Error(`disk compile failed for ${file}: ${text}`);
  }
  return out.outputText;
}

export async function load(url, context, nextLoad) {
  if (url === AURA_URL) {
    return {
      format: 'module',
      shortCircuit: true,
      source: `
        export function auraNavigate(href, options) {
          const bucket = globalThis.__sharedRunnerNav;
          if (Array.isArray(bucket)) bucket.push({ href: String(href ?? ''), options: options ?? {} });
          return true;
        }
        export function auraNavigateFromEvent() {}
      `,
    };
  }
  const diskTs = diskTsFile(url);
  if (diskTs) {
    return { format: 'module', shortCircuit: true, source: compileDiskTs(diskTs, ts.ModuleKind.ESNext) };
  }
  return nextLoad(url, context);
}
