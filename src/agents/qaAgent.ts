import {globSync} from 'node:fs';
import {readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {loadRules} from '../core/ruleLoader.js';
import {scanRepo} from '../core/repoScanner.js';
import type {Finding, QaReport} from '../core/types.js';
import {runCursorAgent} from './agentRunner.js';

export async function answerCodebaseQuestion(
  cwd: string,
  question: string,
): Promise<QaReport> {
  const repo = scanRepo(cwd);
  const rules = loadRules(cwd);
  const contextFiles = collectRelevantFiles(cwd, question);

  const agentOutput = await runCursorAgent(
    buildQaPrompt({question, repo, rules, contextFiles}),
    cwd,
  );

  if (agentOutput.trim()) {
    return {
      answer: agentOutput.trim(),
      findings: [],
      limitations: [],
    };
  }

  return {
    answer: buildLocalAnswer(question, contextFiles),
    findings: buildQaFindings(contextFiles),
    limitations: ['CURSOR_API_KEY is not set; used lightweight local file matching only.'],
  };
}

function collectRelevantFiles(
  cwd: string,
  question: string,
): Array<{file: string; excerpt: string}> {
  const terms = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}_/-]+/u)
    .filter(term => term.length >= 3)
    .slice(0, 12);

  const files = globSync('**/*.{ts,tsx,js,jsx,vue,svelte,md}', {
    cwd,
    exclude: ['node_modules/**', 'dist/**', 'build/**', '.git/**'],
  });

  return files
    .map(file => {
      const content = readFileSync(join(cwd, file), 'utf8');
      const score = terms.reduce(
        (sum, term) => sum + (content.toLowerCase().includes(term) ? 1 : 0),
        0,
      );
      return {file: relative(cwd, join(cwd, file)), content, score};
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(item => ({
      file: item.file,
      excerpt: item.content.slice(0, 4_000),
    }));
}

function buildQaPrompt(input: unknown): string {
  return `You are a frontend codebase QA agent.

Answer the user's question using only the provided repo context.
Include impact analysis when relevant.
If evidence is insufficient, say what is missing.

Input:
${JSON.stringify(input, null, 2).slice(0, 80_000)}
`;
}

function buildLocalAnswer(
  question: string,
  contextFiles: Array<{file: string; excerpt: string}>,
): string {
  if (contextFiles.length === 0) {
    return `未找到与问题相关的本地文件片段：${question}`;
  }
  const files = contextFiles.map(file => `- ${file.file}`).join('\n');
  return `基于轻量本地匹配，以下文件可能与问题相关：\n${files}\n\n需要配置 CURSOR_API_KEY 才能进行语义级 Codebase QA。`;
}

function buildQaFindings(
  contextFiles: Array<{file: string}>,
): Finding[] {
  return contextFiles.map(file => ({
    riskLevel: 'info',
    title: 'Potentially relevant file for QA question',
    source: {type: 'qa', file: file.file},
    evidence: ['File content matched one or more terms from the question.'],
    confidence: 0.55,
    suggestion: 'Inspect this file as part of the impact analysis.',
  }));
}
