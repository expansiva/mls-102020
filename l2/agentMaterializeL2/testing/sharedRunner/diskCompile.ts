/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/diskCompile.ts" enhancement="_blank"/>

// tsx compiles a file outside the repo without experimentalDecorators, and it loads
// the imported shared through Module._compile. Compile the copy here and keep
// /_<project>_/ on that copy.
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const AURA_SPECIFIER = '/_102033_/l2/shared/layout/auraNavigate.js';
const AURA_STUB = fileURLToPath(new URL('./auraStub.cjs', import.meta.url));

function diskCandidate(specifier: string): string | null {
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

function realDir(dir: string): string {
  try {
    return fs.realpathSync(dir);
  } catch (error) {
    console.error('[sharedRunner] disk root is not readable', error);
    return path.resolve(dir);
  }
}

function isUnderDisk(file: string): boolean {
  const disk = process.env.SHARED_RUNNER_DISK;
  if (!disk) return false;
  const rel = path.relative(realDir(disk), file);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function compileDiskTs(file: string): string {
  const source = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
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

interface CompiledModule {
  _compile(code: string, filename: string): void;
}

interface ModuleHooks {
  _resolveFilename: (request: string, parent: CompiledModule | undefined, isMain: boolean, options: unknown) => string;
  _extensions: Record<string, (mod: CompiledModule, filename: string) => void>;
}

export function installDiskCjs(): void {
  const hooks = Module as unknown as ModuleHooks;
  const previousResolve = hooks._resolveFilename;
  hooks._resolveFilename = function resolveFilename(this: unknown, request, parent, isMain, options) {
    if (request === AURA_SPECIFIER) return AURA_STUB;
    const mapped = diskCandidate(request);
    if (mapped) return mapped;
    return previousResolve.call(this, request, parent, isMain, options);
  };
  const previousTs = hooks._extensions['.ts'];
  hooks._extensions['.ts'] = function loadDiskTs(mod, filename) {
    let file = filename;
    try {
      file = fs.realpathSync(filename);
    } catch (error) {
      console.error('[sharedRunner] ts path is not readable', error);
    }
    if (isUnderDisk(file)) {
      mod._compile(compileDiskTs(file), filename);
      return;
    }
    if (previousTs) {
      previousTs(mod, filename);
      return;
    }
    throw new Error(`no TypeScript loader for ${filename}`);
  };
}
