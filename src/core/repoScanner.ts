import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {RepoProfile} from './types.js';

export function scanRepo(root: string): RepoProfile {
  const packageJsonPath = join(root, 'package.json');
  const packageJson = existsSync(packageJsonPath)
    ? JSON.parse(readFileSync(packageJsonPath, 'utf8'))
    : {};

  const deps = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  return {
    root,
    packageManager: detectPackageManager(root),
    frameworkHints: detectFrameworks(deps),
    scripts: packageJson.scripts ?? {},
    hasTypeScript:
      existsSync(join(root, 'tsconfig.json')) || Boolean(deps.typescript),
    hasEslint:
      existsSync(join(root, 'eslint.config.js')) ||
      existsSync(join(root, '.eslintrc.js')) ||
      existsSync(join(root, '.eslintrc.cjs')) ||
      Boolean(deps.eslint),
    testHints: detectTests(deps, packageJson.scripts ?? {}),
  };
}

function detectPackageManager(root: string): RepoProfile['packageManager'] {
  if (existsSync(join(root, 'pnpm-lock.yaml'))) return 'pnpm';
  if (existsSync(join(root, 'yarn.lock'))) return 'yarn';
  if (existsSync(join(root, 'bun.lockb'))) return 'bun';
  if (existsSync(join(root, 'package-lock.json'))) return 'npm';
  return undefined;
}

function detectFrameworks(deps: Record<string, unknown>): string[] {
  const hints: string[] = [];
  for (const name of ['react', 'vue', 'next', 'nuxt', 'vite', 'svelte']) {
    if (deps[name]) hints.push(name);
  }
  return hints;
}

function detectTests(
  deps: Record<string, unknown>,
  scripts: Record<string, string>,
): string[] {
  const hints = new Set<string>();
  for (const name of ['jest', 'vitest', '@testing-library/react', 'playwright']) {
    if (deps[name]) hints.add(name);
  }
  for (const [name, script] of Object.entries(scripts)) {
    if (name.includes('test') || script.includes('test')) hints.add(script);
  }
  return [...hints];
}
