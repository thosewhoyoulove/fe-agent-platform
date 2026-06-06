import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {RuleDocument} from './types.js';

const RULE_FILES = [
  'README.md',
  'CONTRIBUTING.md',
  'AGENTS.md',
  '.cursor/rules',
  '.cursorrules',
];

export function loadRules(root: string): RuleDocument[] {
  const docs: RuleDocument[] = [];

  for (const relativePath of RULE_FILES) {
    const absolutePath = join(root, relativePath);
    if (!existsSync(absolutePath)) continue;

    try {
      docs.push({
        file: relativePath,
        content: readFileSync(absolutePath, 'utf8').slice(0, 12_000),
      });
    } catch {
      // Rule files are advisory; unreadable files should not block review.
    }
  }

  return docs;
}
