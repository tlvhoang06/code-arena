import { Route, Routes, useParams } from 'react-router-dom';
import { WorkspaceFeatureStub } from '@/core/router/FeatureStub';
import { PracticeListPage } from './PracticeListPage';

/**
 * Nested AppShell routes for the Practice module (`/practice/*`).
 */
export function PracticeAppRoutes() {
  return (
    <Routes>
      <Route index element={<PracticeListPage mode="all" />} />
      <Route path="bookmarks" element={<PracticeListPage mode="bookmarks" />} />
      <Route path="*" element={<PracticeListPage mode="all" />} />
    </Routes>
  );
}

/**
 * Full-viewport Practice code editor workspace (`/practice/solve/:problemId`).
 */
export function PracticeWorkspacePage() {
  const { problemId } = useParams<{ problemId: string }>();

  return (
    <WorkspaceFeatureStub
      modeLabel="PRACTICE"
      title={`Bài tập #${problemId ?? '1'}`}
      backTo="/practice"
      backLabel="Practice"
      owner="Nguyễn Ngọc Quang"
      taskId="Task FE-03"
      apiContractRef="docs/api-contract.md · §4 Practice & Submissions"
      centerLabel="Sandbox go-judge"
    />
  );
}
