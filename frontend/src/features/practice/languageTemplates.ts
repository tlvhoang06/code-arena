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
