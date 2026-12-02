import { useParams } from 'react-router-dom';
import { WorkspaceFeatureStub } from '@/core/router/FeatureStub';

/**
 * Full-viewport 1v1 ranked/private match workspace shell entry point.
 */
export function MatchWorkspacePage() {
  const { matchId } = useParams<{ matchId: string }>();

  return (
    <WorkspaceFeatureStub
      modeLabel="1VS1 MATCH"
      title={`Phòng đấu 1vs1 #${matchId ?? '1'}`}
      backTo="/"
      backLabel="Arena"
      owner="Nguyễn Ngọc Quang"
      taskId="Task FE-04"
      apiContractRef="docs/api-contract.md · §7 Matchmaking & Match"
      centerLabel="15:00"
    />
  );
}
