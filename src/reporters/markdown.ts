import type {Finding, QaReport, ReviewReport} from '../core/types.js';

export function renderReviewMarkdown(report: ReviewReport): string {
  return [
    '# Frontend Code Review Report',
    '',
    `## Summary`,
    '',
    report.summary,
    '',
    renderFindings(report.findings),
    '',
    '## Test Suggestions',
    '',
    renderList(report.testSuggestions),
    '',
    '## Limitations',
    '',
    renderList(report.limitations),
  ].join('\n');
}

export function renderQaMarkdown(report: QaReport): string {
  return [
    '# Codebase QA Report',
    '',
    '## Answer',
    '',
    report.answer,
    '',
    renderFindings(report.findings),
    '',
    '## Limitations',
    '',
    renderList(report.limitations),
  ].join('\n');
}

function renderFindings(findings: Finding[]): string {
  if (findings.length === 0) {
    return ['## Findings', '', 'No findings.'].join('\n');
  }

  return [
    '## Findings',
    '',
    ...findings.map((finding, index) =>
      [
        `### ${index + 1}. [${finding.riskLevel}] ${finding.title}`,
        '',
        `- Source: ${finding.source.type}${finding.source.file ? ` / ${finding.source.file}` : ''}`,
        `- Confidence: ${finding.confidence}`,
        `- Evidence:`,
        ...finding.evidence.map(item => `  - ${item}`),
        `- Suggestion: ${finding.suggestion}`,
      ].join('\n'),
    ),
  ].join('\n\n');
}

function renderList(items: string[]): string {
  if (items.length === 0) return 'None.';
  return items.map(item => `- ${item}`).join('\n');
}
