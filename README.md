# Frontend Engineering Agent Platform

Internal MVP for two frontend engineering agents:

- Code Review Agent: reviews GitHub PRs, local diffs, or diff files.
- Codebase QA Agent: answers basic repo questions and impact-analysis questions.

The MVP outputs Markdown reports and JSON findings. It does not post line comments,
apply patches, run a web dashboard, or store history in a database.

## Setup

```bash
npm install
npm run build
```

For semantic agent analysis, configure:

```bash
set CURSOR_API_KEY=cursor_...
```

Without `CURSOR_API_KEY`, the CLI still runs with lightweight local heuristics.

## Commands

```bash
npm run dev -- review --pr https://github.com/org/repo/pull/123
npm run dev -- review --base main --head HEAD
npm run dev -- review --diff-file ./change.diff
npm run dev -- qa "修改订单列表会影响哪些模块？"
```

Write reports to files:

```bash
npm run dev -- review --base main --markdown-out review.md --json-out findings.json
```

## Finding Schema

```ts
type Finding = {
  riskLevel: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  source: {
    type: 'diff' | 'static-analysis' | 'repo-context' | 'project-rule' | 'qa';
    file?: string;
    symbol?: string;
    url?: string;
  };
  evidence: string[];
  confidence: number;
  suggestion: string;
};
```

## Guardrails

- Findings must include verifiable evidence.
- Low-confidence guesses should stay out of high-priority findings.
- Suggestions should be actionable.
- The MVP does not generate automatic patches or GitHub line comments.
