#!/usr/bin/env node
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Command} from 'commander';
import {answerCodebaseQuestion} from './agents/qaAgent.js';
import {reviewCode} from './agents/reviewAgent.js';
import {renderQaMarkdown, renderReviewMarkdown} from './reporters/markdown.js';

const program = new Command();

program
  .name('fe-agent')
  .description('Frontend engineering agent platform MVP')
  .version('0.1.0');

program
  .command('review')
  .description('Review a GitHub PR, local branch diff, or diff file')
  .option('--pr <url>', 'GitHub PR URL')
  .option('--base <ref>', 'Base git ref for local diff')
  .option('--head <ref>', 'Head git ref for local diff', 'HEAD')
  .option('--diff-file <path>', 'Path to a unified diff file')
  .option('--cwd <path>', 'Repository root', process.cwd())
  .option('--markdown-out <path>', 'Write Markdown report to file')
  .option('--json-out <path>', 'Write JSON report to file')
  .action(async options => {
    const cwd = resolve(options.cwd);
    const report = await reviewCode({
      cwd,
      pr: options.pr,
      base: options.base,
      head: options.head,
      diffFile: options.diffFile ? resolve(options.diffFile) : undefined,
    });

    const markdown = renderReviewMarkdown(report);
    writeOutputs(markdown, report, options.markdownOut, options.jsonOut);
  });

program
  .command('qa')
  .description('Ask a basic codebase QA or impact-analysis question')
  .argument('<question...>', 'Question to answer')
  .option('--cwd <path>', 'Repository root', process.cwd())
  .option('--markdown-out <path>', 'Write Markdown report to file')
  .option('--json-out <path>', 'Write JSON report to file')
  .action(async (questionParts: string[], options) => {
    const report = await answerCodebaseQuestion(
      resolve(options.cwd),
      questionParts.join(' '),
    );
    const markdown = renderQaMarkdown(report);
    writeOutputs(markdown, report, options.markdownOut, options.jsonOut);
  });

program.parseAsync().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

function writeOutputs(
  markdown: string,
  report: unknown,
  markdownOut?: string,
  jsonOut?: string,
): void {
  if (markdownOut) {
    writeFileSync(resolve(markdownOut), markdown);
  }
  if (jsonOut) {
    writeFileSync(resolve(jsonOut), `${JSON.stringify(report, null, 2)}\n`);
  }
  if (!markdownOut && !jsonOut) {
    console.log(markdown);
  }
}
