import { Route, Routes, useParams } from 'react-router-dom';
import { AppFeatureStub, WorkspaceFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for the Practice module (`/practice/*`).
 */
export function PracticeAppRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Luyện tập (Practice Dojo)"
            description="Kho bài tập thuật toán, bộ lọc độ khó/tag và lịch sử nộp bài."
            owner="Nguyễn Ngọc Quang"
            taskId="Task FE-03"
            apiContractRef="docs/api-contract.md · §4 Practice & Submissions"
            sectionTitle="Practice Dojo"
          />
        }
      />
      <Route
        path="bookmarks"
        element={
          <AppFeatureStub
            title="Practice Bookmarks"
            description="Danh sách bài tập đánh dấu luyện tập lại."
            owner="Nguyễn Ngọc Quang"
            taskId="Task FE-03"
            apiContractRef="docs/api-contract.md · §4 Practice & Submissions"
            sectionTitle="Bookmarks"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Luyện tập (Practice Dojo)"
            description="Kho bài tập thuật toán, bộ lọc độ khó/tag và lịch sử nộp bài."
            owner="Nguyễn Ngọc Quang"
            taskId="Task FE-03"
            apiContractRef="docs/api-contract.md · §4 Practice & Submissions"
            sectionTitle="Practice Dojo"
          />
        }
      />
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
