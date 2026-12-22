import type { SubmissionLanguage } from '@/core/types/api';

export interface LanguageConfig {
  value: SubmissionLanguage;
  label: string;
  monacoLanguage: 'cpp' | 'java' | 'python';
  starterCode: string;
}

export const SUBMISSION_LANGUAGES: readonly LanguageConfig[] = [
  {
    value: 'CPP17',
    label: 'C++17 (GCC)',
    monacoLanguage: 'cpp',
    starterCode: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Viết lời giải của bạn tại đây
    return 0;
}
`,
  },
  {
    value: 'JAVA17',
    label: 'Java 17',
    monacoLanguage: 'java',
    starterCode: `import java.io.BufferedReader;
import java.io.InputStreamReader;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        // Viết lời giải của bạn tại đây
    }
}
`,
  },
  {
    value: 'PYTHON3',
    label: 'Python 3',
    monacoLanguage: 'python',
    starterCode: `import sys

def solve() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    # Viết lời giải của bạn tại đây

if __name__ == "__main__":
    solve()
`,
  },
] as const;

export function getLanguageConfig(language: SubmissionLanguage): LanguageConfig {
  return (
    SUBMISSION_LANGUAGES.find((item) => item.value === language) ?? SUBMISSION_LANGUAGES[0]
  );
}

export function isStarterTemplate(code: string): boolean {
  const normalized = code.trim();
  if (normalized.length === 0) {
    return true;
  }
  return SUBMISSION_LANGUAGES.some((item) => item.starterCode.trim() === normalized);
}

function getDraftStorageKey(problemId: number, language: SubmissionLanguage): string {
  return `codearena_draft_v1_${problemId}_${language}`;
}

export function readDraftCode(problemId: number, language: SubmissionLanguage): string | null {
  try {
    return localStorage.getItem(getDraftStorageKey(problemId, language));
  } catch {
    return null;
  }
}

export function writeDraftCode(
  problemId: number,
  language: SubmissionLanguage,
  code: string
): void {
  try {
    localStorage.setItem(getDraftStorageKey(problemId, language), code);
  } catch {
    // Ignore storage quota errors
  }
}

export interface ActiveDraftSummary {
  problemId: number;
  language: SubmissionLanguage;
}

const DRAFT_KEY_PATTERN = /^codearena_draft_v1_(\d+)_(CPP17|JAVA17|PYTHON3)$/;

/**
 * Checks whether saved source text represents actual user work (non-empty and distinct from starter code).
 */
export function isMeaningfulDraft(code: string | null, language: SubmissionLanguage): boolean {
  if (!code) {
    return false;
  }
  const normalized = code.trim();
  if (normalized.length === 0) {
    return false;
  }
  return normalized !== getLanguageConfig(language).starterCode.trim() && !isStarterTemplate(code);
}

/**
 * Scans `localStorage` for non-empty, non-starter drafts saved under `codearena_draft_v1_*`.
 */
export function listActiveDrafts(): ActiveDraftSummary[] {
  const drafts: ActiveDraftSummary[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      const match = DRAFT_KEY_PATTERN.exec(key);
      if (!match) continue;
      const problemId = Number(match[1]);
      const language = match[2] as SubmissionLanguage;
      if (!Number.isSafeInteger(problemId) || problemId <= 0) continue;
      const content = localStorage.getItem(key);
      if (isMeaningfulDraft(content, language)) {
        drafts.push({ problemId, language });
      }
    }
  } catch {
    return [];
  }
  return drafts.sort((a, b) => a.problemId - b.problemId);
}

/**
 * Returns true if the given problem has at least one meaningful draft saved in `localStorage`.
 */
export function hasActiveDraftForProblem(problemId: number): boolean {
  return SUBMISSION_LANGUAGES.some((lang) =>
    isMeaningfulDraft(readDraftCode(problemId, lang.value), lang.value)
  );
}
