import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminConsolePage } from './AdminConsolePage';
import { ProblemStudioPage } from './ProblemStudioPage';
import { SetterDashboardPage } from './SetterDashboardPage';

/**
 * Nested AppShell routes for Problem Setter workspace (`/setter/*`).
 */
export function SetterAppRoutes() {
  return (
    <Routes>
      <Route index element={<SetterDashboardPage />} />
      <Route path="new" element={<ProblemStudioPage />} />
      <Route path=":problemId" element={<ProblemStudioPage />} />
      <Route path="*" element={<Navigate to="/setter" replace />} />
    </Routes>
  );
}

/**
 * Nested AppShell routes for Admin moderation & system console (`/admin/*`).
 */
export function AdminAppRoutes() {
  return (
    <Routes>
      <Route index element={<AdminConsolePage />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
