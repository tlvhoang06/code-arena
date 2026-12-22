import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ApiClientError } from '@/core/api/httpClient';
import type { PublicUserProfile } from '@/core/types/api';
import { PageHeader } from '@/shared/layouts';
import { Button, ErrorState, LoadingState, ProfileUserCard } from '@/shared/ui';
import { getPublicProfile, parsePositiveUserId } from './profileApi';
import {
  MatchHistorySection,
  ProfileActivityHeatmapCard,
  formatShortDateTime,
} from './ProfileShared';
import { RankBadge } from './RankBadge';

/**
 * Read-only public profile page (`/users/:userId`) wired to `GET /api/users/{id}/profile`.
 */
export function PublicUserProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const parsedId = parsePositiveUserId(userId);

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(parsedId !== null);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    parsedId === null ? 'ID người dùng không hợp lệ.' : null
  );

  const loadPublicProfile = useCallback(async (id: number) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await getPublicProfile(id);
      setProfile(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể tải hồ sơ người dùng.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (parsedId === null) {
      setLoading(false);
      setProfile(null);
      setErrorMessage('ID người dùng không hợp lệ.');
      return;
    }
    void loadPublicProfile(parsedId);
  }, [parsedId, loadPublicProfile]);

  const headerAction = (
    <Button asChild variant="outline" size="sm">
      <Link to="/">
        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
        Về Arena
      </Link>
    </Button>
  );

  if (parsedId === null || errorMessage) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Hồ sơ người chơi"
          breadcrumbs={[
            { label: 'Arena', to: '/' },
            { label: userId ? `#${userId}` : 'Hồ sơ' },
          ]}
          actions={headerAction}
        />
        <ErrorState
          title="Không thể hiển thị hồ sơ"
          message={errorMessage ?? 'Không tìm thấy người dùng.'}
          onRetry={parsedId !== null ? () => void loadPublicProfile(parsedId) : undefined}
          action={headerAction}
        />
      </div>
    );
  }

  if (loading || !profile) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Hồ sơ người chơi"
          breadcrumbs={[{ label: 'Arena', to: '/' }, { label: `#${parsedId}` }]}
          actions={headerAction}
        />
        <LoadingState variant="skeleton" rows={4} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hồ sơ · ${profile.displayName}`}
        description="Thông tin xếp hạng ELO công khai và lịch sử các trận đấu gần nhất."
        breadcrumbs={[
          { label: 'Arena', to: '/' },
          { label: `@${profile.username}` },
        ]}
        actions={headerAction}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(280px,320px)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20">
          <ProfileUserCard
            displayName={profile.displayName}
            username={profile.username}
            avatarUrl={profile.avatarUrl}
            rankBadge={<RankBadge rankTitle={profile.rankTitle} />}
            eloRating={profile.eloRating}
            eloDelta={profile.recentMatches[0]?.eloDelta ?? undefined}
            winsCount={profile.winsCount}
            lossesCount={profile.lossesCount}
            drawsCount={profile.drawsCount}
            createdAtFormatted={formatShortDateTime(profile.createdAt)}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <ProfileActivityHeatmapCard recentMatches={profile.recentMatches} />
          <MatchHistorySection matches={profile.recentMatches} />
        </div>
      </div>
    </div>
  );
}
