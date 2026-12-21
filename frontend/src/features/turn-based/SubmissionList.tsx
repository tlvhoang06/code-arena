import {
  Badge,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import type { MatchTurnItem } from '@/core/types/api';
import type { OwnSubmission } from './turnBasedTypes';
import { describeSubmission } from './verdictMeta';

const timeFormat = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'medium' });

function turnNumberOf(submission: OwnSubmission, turns: MatchTurnItem[]): number | null {
  const at = Date.parse(submission.submittedAt);
  const turn = turns.find(
    (item) =>
      at >= Date.parse(item.startedAt) &&
      at < (item.completedAt ? Date.parse(item.completedAt) : Number.POSITIVE_INFINITY)
  );
  return turn?.turnNumber ?? null;
}

export interface SubmissionListProps {
  submissions: OwnSubmission[];
  /** The player's own turns, to tell in which turn each submission was made. */
  myTurns: MatchTurnItem[];
}

/** The player's own submissions in this match. The opponent's code and verdicts are never shown. */
export function SubmissionList({ submissions, myTurns }: SubmissionListProps) {
  if (submissions.length === 0) {
    return (
      <EmptyState
        title="Chưa có bài nộp"
        description="Mỗi lượt của bạn được nộp một bài. Bài nộp sẽ hiện ở đây kèm kết quả chấm."
      />
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Lượt</TableHead>
          <TableHead>Thời điểm</TableHead>
          <TableHead>Kết quả</TableHead>
          <TableHead className="text-right">Test</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...submissions].reverse().map((submission) => {
          const meta = describeSubmission(submission);
          const turn = turnNumberOf(submission, myTurns);
          return (
            <TableRow key={submission.id}>
              <TableCell className="ca-tabular">{turn ?? '—'}</TableCell>
              <TableCell className="ca-tabular">
                {timeFormat.format(new Date(submission.submittedAt))}
              </TableCell>
              <TableCell>
                <Badge tone={meta.tone} mono>
                  {meta.label}
                </Badge>
              </TableCell>
              <TableCell className="ca-tabular text-right">
                {submission.passedTestCases !== null && submission.totalTestCases !== null
                  ? `${submission.passedTestCases}/${submission.totalTestCases}`
                  : '—'}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
