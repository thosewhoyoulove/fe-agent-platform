import {readFileSync} from 'node:fs';
import parseDiff from 'parse-diff';
import {runCommand} from './exec.js';
import type {ChangedFile, ReviewInput} from './types.js';

export async function collectDiff(input: ReviewInput): Promise<{
  rawDiff: string;
  files: ChangedFile[];
  limitations: string[];
}> {
  const limitations: string[] = [];
  let rawDiff = '';

  if (input.diffFile) {
    rawDiff = readFileSync(input.diffFile, 'utf8');
  } else if (input.pr) {
    rawDiff = await collectGitHubPrDiff(input.pr, input.cwd, limitations);
  } else {
    const args = input.base
      ? ['diff', `${input.base}...${input.head ?? 'HEAD'}`]
      : ['diff', '--cached'];
    const result = await runCommand('git', args, input.cwd);
    rawDiff = result.stdout;
    if (!rawDiff && input.base == null) {
      rawDiff = (await runCommand('git', ['diff'], input.cwd)).stdout;
    }
  }

  return {
    rawDiff,
    files: parseChangedFiles(rawDiff),
    limitations,
  };
}

async function collectGitHubPrDiff(
  prUrl: string,
  cwd: string,
  limitations: string[],
): Promise<string> {
  const diffUrl = prUrl.endsWith('.diff') ? prUrl : `${prUrl}.diff`;
  const ghResult = await runCommand('gh', ['pr', 'diff', prUrl], cwd);
  if (ghResult.exitCode === 0 && ghResult.stdout.trim()) {
    return ghResult.stdout;
  }

  const response = await fetch(diffUrl, {
    headers: {'User-Agent': 'fe-agent-platform'},
  });
  if (!response.ok) {
    limitations.push(
      `Unable to fetch PR diff: ${response.status} ${response.statusText}`,
    );
    return '';
  }
  limitations.push('Fetched PR diff over unauthenticated HTTP; private PRs require gh.');
  return response.text();
}

function parseChangedFiles(rawDiff: string): ChangedFile[] {
  return parseDiff(rawDiff).map(file => ({
    file: file.to ?? file.from ?? 'unknown',
    additions: file.additions,
    deletions: file.deletions,
    hunks: file.chunks.map(chunk => chunk.content),
    patch: file.chunks
      .map(chunk => {
        const changes = chunk.changes
          .map(change => `${change.type === 'add' ? '+' : change.type === 'del' ? '-' : ' '}${change.content}`)
          .join('\n');
        return `${chunk.content}\n${changes}`;
      })
      .join('\n'),
  }));
}
