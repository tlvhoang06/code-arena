import { useCallback, useEffect, useState } from 'react';
import type { ProblemDetail, ProblemDifficulty } from '@/core/types/api';
import { Badge, type BadgeProps, EmptyState, ErrorState, LoadingState } from '@/shared/ui';
import { getErrorMessage, type TurnBasedApi } from './turnBasedApi';

const DIFFICULTY: Record<ProblemDifficulty, { label: string; tone: BadgeProps['tone'] }> = {
  EASY: { label: 'Dễ', tone: 'success' },
  MEDIUM: { label: 'Trung bình', tone: 'warning' },
  HARD: { label: 'Khó', tone: 'danger' },
};

type ProblemState =
  | { kind: 'loading' }
  | { kind: 'ready'; problem: ProblemDetail }
  | { kind: 'error'; message: string };

function Section({ title, children }: { title: string; children: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="ed-label">{title}</h3>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">{children}</p>
    </section>
  );
}

function Sample({ title, children }: { title: string; children: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="ed-label">{title}</h3>
      <pre className="overflow-x-auto border border-border-subtle bg-elevated p-3 font-mono text-sm text-ink-primary">
        {children}
      </pre>
    </div>
  );
}

export interface ProblemStatementProps {
  api: TurnBasedApi;
  problemId: number | null;
}

/** The one problem of the match (`GET /api/problems/{id}`), shown as plain text. */
export function ProblemStatement({ api, problemId }: ProblemStatementProps) {
  const [state, setState] = useState<ProblemState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (problemId === null) {
      return undefined;
    }
    let disposed = false;
    setState({ kind: 'loading' });
    api
      .fetchProblem(problemId)
      .then((problem) => {
        if (!disposed) {
          setState({ kind: 'ready', problem });
        }
      })
      .catch((error: unknown) => {
        if (!disposed) {
          setState({ kind: 'error', message: getErrorMessage(error, 'Không tải được đề bài.') });
        }
      });
    return () => {
      disposed = true;
    };
  }, [api, problemId, attempt]);

  if (problemId === null) {
    return <EmptyState title="Trận chưa có đề" description="Đề bài sẽ hiện khi trận bắt đầu." />;
  }
  if (state.kind === 'loading') {
    return <LoadingState variant="skeleton" rows={6} label="Đang tải đề bài..." />;
  }
  if (state.kind === 'error') {
    return <ErrorState title="Không tải được đề bài" message={state.message} onRetry={retry} />;
  }

  const { problem } = state;
  const difficulty = DIFFICULTY[problem.difficulty];
  return (
    <article aria-labelledby="turn-problem-title" className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={difficulty.tone}>{difficulty.label}</Badge>
          <span className="ed-label ca-tabular">
            {problem.timeLimitMs} ms · {problem.memoryLimitMb} MB
          </span>
        </div>
        <h2
          id="turn-problem-title"
          className="text-3xl font-semibold tracking-tight text-balance text-ink-primary"
        >
          {problem.title}
        </h2>
      </header>
      <p className="whitespace-pre-wrap leading-relaxed text-ink-secondary">{problem.description}</p>
      {problem.inputFormat ? <Section title="Dữ liệu vào">{problem.inputFormat}</Section> : null}
      {problem.outputFormat ? <Section title="Kết quả">{problem.outputFormat}</Section> : null}
      {problem.constraintsText ? (
        <Section title="Giới hạn">{problem.constraintsText}</Section>
      ) : null}
      {problem.sampleInput || problem.sampleOutput ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {problem.sampleInput ? <Sample title="Ví dụ vào">{problem.sampleInput}</Sample> : null}
          {problem.sampleOutput ? <Sample title="Ví dụ ra">{problem.sampleOutput}</Sample> : null}
        </div>
      ) : null}
    </article>
  );
}
