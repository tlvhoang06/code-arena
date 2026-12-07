import { Route, Routes } from 'react-router-dom';
import { PracticeListPage } from './PracticeListPage';
import { PracticeWorkspacePage } from './PracticeWorkspacePage';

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

export { PracticeWorkspacePage };
