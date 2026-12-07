import { Route, Routes } from 'react-router-dom';
import { ProfilePage } from './ProfilePage';
import { PublicUserProfilePage } from './PublicUserProfilePage';

/** Nested routes mounted at `/profile/*` inside `AppShell`. */
export function ProfileAppRoutes() {
  return (
    <Routes>
      <Route index element={<ProfilePage />} />
      <Route path="*" element={<ProfilePage />} />
    </Routes>
  );
}

export { PublicUserProfilePage };
