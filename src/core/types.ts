export type RiskLevel = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type FindingSourceType =
  | 'diff'
  | 'static-analysis'
  | 'repo-context'
  | 'project-rule'
  | 'qa';

export type FindingSource = {
  type: FindingSourceType;
  file?: string;
  symbol?: string;
  url?: string;
};

export type Finding = {
  riskLevel: RiskLevel;
  title: string;
  source: FindingSource;
  evidence: string[];
  confidence: number;
  suggestion: string;
};

export type RepoProfile = {
  root: string;
  packageManager?: 'npm' | 'pnpm' | 'yarn' | 'bun';
  frameworkHints: string[];
  scripts: Record<string, string>;
  hasTypeScript: boolean;
  hasEslint: boolean;
  testHints: string[];
};

export type RuleDocument = {
  file: string;
  content: string;
};

export type ChangedFile = {
  file: string;
  additions: number;
  deletions: number;
  hunks: string[];
  patch?: string;
};

export type ReviewInput = {
  cwd: string;
  pr?: string;
  base?: string;
  head?: string;
  diffFile?: string;
};

export type ReviewReport = {
  summary: string;
  findings: Finding[];
  testSuggestions: string[];
  limitations: string[];
};

export type QaReport = {
  answer: string;
  findings: Finding[];
  limitations: string[];
};
