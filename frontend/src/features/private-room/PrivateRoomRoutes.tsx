import { Navigate, Route, Routes } from 'react-router-dom';
import { PrivateRoomHubPage } from './PrivateRoomHubPage';
import { PrivateRoomLobbyPage } from './PrivateRoomLobbyPage';

/**
 * Nested AppShell routes for Private Room hub and realtime lobby (`/rooms/*`).
 */
export function PrivateRoomAppRoutes() {
  return (
    <Routes>
      <Route index element={<PrivateRoomHubPage />} />
      <Route path=":roomCode" element={<PrivateRoomLobbyPage />} />
      <Route path="*" element={<Navigate to="/rooms" replace />} />
    </Routes>
  );
}
