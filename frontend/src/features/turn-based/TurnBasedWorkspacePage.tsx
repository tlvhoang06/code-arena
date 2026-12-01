import { useParams } from 'react-router-dom';
import { WorkspaceFeatureStub } from '@/core/router/FeatureStub';

/**
 * Full-viewport turn-based battle workspace (`/matches/:matchId/turn-based`).
 */
export function TurnBasedWorkspacePage() {
  const { matchId } = useParams<{ matchId: string }>();

  return (
    <WorkspaceFeatureStub
      modeLabel="TURN-BASED"
      title={`Trận Turn-Based #${matchId ?? '1'}`}
      backTo="/"
      backLabel="Arena"
      owner="Trần Nam Việt"
      taskId="Task FE-08"
      apiContractRef="docs/api-contract.md · §7.4 Turn-Based 10m/turn"
      centerLabel="10:00 / lượt"
    />
  );
}
