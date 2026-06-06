import {collectDiff} from '../core/diffCollector.js';
import {loadRules} from '../core/ruleLoader.js';
import {scanRepo} from '../core/repoScanner.js';
import type {Finding, ReviewInput, ReviewReport} from '../core/types.js';
import {runCursorAgent} from './agentRunner.js';

export async function reviewCode(input: ReviewInput): Promise<ReviewReport> {
  const repo = scanRepo(input.cwd);
  const rules = loadRules(input.cwd);
  const diff = await collectDiff(input);
  const localFindings = createHeuristicFindings(diff.files);

  const agentOutput = await runCursorAgent(
    buildReviewPrompt({
      repo,
      rules,
      files: diff.files,
      localFindings,
      limitations: diff.limitations,
    }),
    input.cwd,
  );

  const agentFindings = extractFindings(agentOutput);
  const findings = mergeFindings([...localFindings, ...agentFindings]);

  return {
    summary: buildSummary(diff.files, repo.frameworkHints),
    findings,
    testSuggestions: buildTestSuggestions(diff.files),
    limitations: [
      ...diff.limitations,
      ...(agentOutput ? [] : ['CURSOR_API_KEY is not set; used local heuristics only.']),
      ...(diff.files.length === 0 ? ['No changed files were detected in the diff.'] : []),
    ],
  };
}

function createHeuristicFindings(files: {file: string; patch?: string}[]): Finding[] {
  const findings: Finding[] = [];

  for (const file of files) {
    const patch = file.patch ?? '';
    if (/\bJSON\.stringify\(/.test(patch) && /\buseMemo\b|\buseEffect\b/.test(patch)) {
      findings.push({
        riskLevel: 'medium',
        title: 'Hook dependency uses JSON.stringify',
        source: {type: 'diff', file: file.file},
        evidence: ['Diff includes JSON.stringify(...) in a hook-related change.'],
        confidence: 0.72,
        suggestion:
          'Prefer stable option normalization or caller-provided memoization instead of JSON.stringify in dependency arrays.',
      });
    }

    if (/\bas any\b|:\s*any\b/.test(patch)) {
      findings.push({
        riskLevel: 'medium',
        title: 'New any usage weakens TypeScript guarantees',
        source: {type: 'diff', file: file.file},
        evidence: ['Diff adds or changes an explicit any type.'],
        confidence: 0.74,
        suggestion:
          'Replace any with a specific type or a narrowed unknown flow so downstream review can verify the contract.',
      });
    }

    if (/TODO|FIXME/.test(patch)) {
      findings.push({
        riskLevel: 'low',
        title: 'Diff adds unresolved TODO/FIXME marker',
        source: {type: 'diff', file: file.file},
        evidence: ['Diff includes TODO or FIXME text.'],
        confidence: 0.7,
        suggestion:
          'Resolve the marker before merging or link it to a tracked follow-up if it is intentionally deferred.',
      });
    }

    if (isFrontendFile(file.file) && !hasNearbyTest(files, file.file)) {
      findings.push({
        riskLevel: 'info',
        title: 'Frontend change has no nearby test update',
        source: {type: 'diff', file: file.file},
        evidence: ['Changed frontend source file without a matching test file in this diff.'],
        confidence: 0.62,
        suggestion:
          'Add or update focused tests for the changed behavior, especially state transitions, API failure states, and user interaction paths.',
      });
    }
  }

  return findings;
}

function buildReviewPrompt(input: unknown): string {
  return `You are a frontend code review agent.

Return ONLY JSON with this shape:
{"findings":[{"riskLevel":"critical|high|medium|low|info","title":"...","source":{"type":"diff|static-analysis|repo-context|project-rule","file":"..."},"evidence":["..."],"confidence":0.8,"suggestion":"..."}]}

Review guardrails:
- Only report verifiable findings from diff, repo profile, project rules, or static context.
- Focus on React/Vue, TypeScript, state, API/permission, accessibility, tests, and static-analysis risks.
- Do not propose automatic patches.

Context:
${JSON.stringify(input, null, 2).slice(0, 80_000)}
`;
}

function extractFindings(output: string): Finding[] {
  if (!output.trim()) return [];
  const jsonMatch = output.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];
  try {
    const parsed = JSON.parse(jsonMatch[0]) as {findings?: Finding[]};
    return Array.isArray(parsed.findings) ? parsed.findings : [];
  } catch {
    return [];
  }
}

function mergeFindings(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter(finding => {
    const key = `${finding.title}:${finding.source.file ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildSummary(
  files: {file: string; additions: number; deletions: number}[],
  frameworkHints: string[],
): string {
  const additions = files.reduce((sum, file) => sum + file.additions, 0);
  const deletions = files.reduce((sum, file) => sum + file.deletions, 0);
  return `Reviewed ${files.length} changed files (${additions} additions, ${deletions} deletions). Framework hints: ${frameworkHints.join(', ') || 'unknown'}.`;
}

function buildTestSuggestions(files: {file: string}[]): string[] {
  const suggestions = new Set<string>();
  if (files.some(file => isFrontendFile(file.file))) {
    suggestions.add('Run focused component or hook tests for changed frontend behavior.');
  }
  if (files.some(file => file.file.includes('api') || file.file.includes('service'))) {
    suggestions.add('Cover loading, error, and permission failure paths for changed API calls.');
  }
  if (files.some(file => file.file.includes('compiler') || file.file.includes('eslint'))) {
    suggestions.add('Add positive and negative rule/compiler regression tests.');
  }
  return [...suggestions];
}

function isFrontendFile(file: string): boolean {
  return /\.(tsx?|jsx?|vue|svelte)$/.test(file) && !isTestFile(file);
}

function isTestFile(file: string): boolean {
  return /(\.|\/)(test|spec)\.(tsx?|jsx?)$|__tests__/.test(file);
}

function hasNearbyTest(files: {file: string}[], sourceFile: string): boolean {
  const base = sourceFile.replace(/\.(tsx?|jsx?|vue|svelte)$/, '');
  return files.some(file => isTestFile(file.file) && file.file.startsWith(base));
}
