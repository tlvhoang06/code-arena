import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react';
import { ApiClientError } from '@/core/api/httpClient';
import { useAuth } from '@/core/auth';
import type { EloHistoryItem, PageResponse, RecentMatchSummary, UserProfile } from '@/core/types/api';
import { PageHeader } from '@/shared/layouts';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  IllustratedAvatar,
  Input,
  Label,
  LoadingState,
  ProfileUserCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/shared/ui';
import { EloSparkline } from './EloSparkline';
import { getMyEloHistory, getMyProfile, getPublicProfile, updateMyProfile } from './profileApi';
import {
  MatchHistorySection,
  ProfileActivityHeatmapCard,
  formatShortDateTime,
} from './ProfileShared';
import { RankBadge } from './RankBadge';

/**
 * Authenticated coder's profile dashboard (`/profile`) with ELO trend, match history, and inline editor.
 */
export function ProfilePage() {
  const { refreshUser } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [recentMatches, setRecentMatches] = useState<RecentMatchSummary[]>([]);
  const [eloPageData, setEloPageData] = useState<PageResponse<EloHistoryItem> | null>(null);
  const [eloPage, setEloPage] = useState(0);
  const [latestEloDelta, setLatestEloDelta] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [eloLoading, setEloLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  const [debouncedPreviewUrl, setDebouncedPreviewUrl] = useState('');
  const [previewAvatarFailed, setPreviewAvatarFailed] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const displayNameId = useId();
  const avatarUrlId = useId();
  const displayNameRef = useRef<HTMLInputElement | null>(null);
  const avatarUrlRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const trimmed = avatarUrlDraft.trim();
    if (!trimmed) {
      setDebouncedPreviewUrl('');
      setPreviewAvatarFailed(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedPreviewUrl(trimmed);
      setPreviewAvatarFailed(false);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [avatarUrlDraft]);

  useEffect(() => {
    if (!isEditing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        setIsEditing(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditing, saving]);

  const loadInitialProfile = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const me = await getMyProfile();
      setProfile(me);
      setDisplayNameDraft(me.displayName);
      setAvatarUrlDraft(me.avatarUrl ?? '');

      try {
        const eloRes = await getMyEloHistory({ page: 0, size: 20, sort: 'createdAt,desc' });
        setEloPageData(eloRes);
        setEloPage(eloRes.page);
        setLatestEloDelta(eloRes.content[0]?.eloDelta);
      } catch {
        setEloPageData({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
        setEloPage(0);
        setLatestEloDelta(undefined);
      }

      try {
        const pub = await getPublicProfile(me.id);
        setRecentMatches(pub.recentMatches);
      } catch {
        setRecentMatches([]);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể tải hồ sơ cá nhân.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialProfile();
  }, [loadInitialProfile]);

  const handleChangeEloPage = async (nextPage: number) => {
    setEloLoading(true);
    try {
      const pageRes = await getMyEloHistory({
        page: nextPage,
        size: 20,
        sort: 'createdAt,desc',
      });
      setEloPageData(pageRes);
      setEloPage(pageRes.page);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Không thể tải trang lịch sử ELO.';
      toast.error(msg);
    } finally {
      setEloLoading(false);
    }
  };

  const openEditForm = () => {
    if (!profile) return;
    const currentAvatar = profile.avatarUrl ?? '';
    setDisplayNameDraft(profile.displayName);
    setAvatarUrlDraft(currentAvatar);
    setDebouncedPreviewUrl(currentAvatar.trim());
    setPreviewAvatarFailed(false);
    setEditError(null);
    setIsEditing(true);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = displayNameDraft.trim();
    const trimmedAvatar = avatarUrlDraft.trim();

    if (trimmedName.length < 1 || trimmedName.length > 100) {
      setEditError('Tên hiển thị phải từ 1 đến 100 ký tự.');
      displayNameRef.current?.focus();
      return;
    }

    if (
      trimmedAvatar.length > 500 ||
      (trimmedAvatar.length > 0 && !/^https?:\/\/\S+$/i.test(trimmedAvatar))
    ) {
      setEditError('Avatar URL tối đa 500 ký tự và phải bắt đầu bằng http:// hoặc https://.');
      avatarUrlRef.current?.focus();
      return;
    }

    setSaving(true);
    setEditError(null);
    try {
      const updated = await updateMyProfile({
        displayName: trimmedName,
        avatarUrl: trimmedAvatar,
      });
      setProfile(updated);
      await refreshUser();
      setIsEditing(false);
      toast.success('Đã cập nhật hồ sơ cá nhân.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setEditError(err.message);
      } else {
        setEditError('Cập nhật hồ sơ thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Hồ sơ cá nhân"
          breadcrumbs={[{ label: 'Arena', to: '/' }, { label: 'Hồ sơ' }]}
        />
        <LoadingState variant="skeleton" rows={5} />
      </div>
    );
  }

  if (errorMessage || !profile) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Hồ sơ cá nhân"
          breadcrumbs={[{ label: 'Arena', to: '/' }, { label: 'Hồ sơ' }]}
        />
        <ErrorState
          title="Không tải được hồ sơ"
          message={errorMessage ?? 'Dữ liệu hồ sơ không khả dụng.'}
          onRetry={() => void loadInitialProfile()}
        />
      </div>
    );
  }

  const eloItems = eloPageData?.content ?? [];
  const trimmedAvatarDraft = avatarUrlDraft.trim();
  const isDirty =
    displayNameDraft.trim() !== profile.displayName ||
    (trimmedAvatarDraft.length > 0 ? trimmedAvatarDraft : null) !== (profile.avatarUrl ?? null);
  const canShowLivePreviewImg =
    /^https?:\/\/\S+$/i.test(debouncedPreviewUrl) && !previewAvatarFailed;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Hồ sơ cá nhân"
        description="Theo dõi chỉ số ELO, huy hiệu rank, lịch sử trận đấu và cập nhật thông tin hiển thị."
        breadcrumbs={[{ label: 'Arena', to: '/' }, { label: 'Hồ sơ' }]}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(280px,320px)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20">
          <ProfileUserCard
            displayName={profile.displayName}
            username={profile.username}
            email={profile.email}
            avatarUrl={profile.avatarUrl}
            rankBadge={<RankBadge rankTitle={profile.rankTitle} />}
            eloRating={profile.eloRating}
            eloDelta={latestEloDelta}
            winsCount={profile.winsCount}
            lossesCount={profile.lossesCount}
            drawsCount={profile.drawsCount}
            createdAtFormatted={formatShortDateTime(profile.createdAt)}
            ctaAction={
              <Button
                type="button"
                variant={isEditing ? 'outline' : 'secondary'}
                size="sm"
                className="w-full"
                onClick={isEditing ? () => setIsEditing(false) : openEditForm}
              >
                {isEditing ? (
                  <>
                    <X aria-hidden="true" data-icon="inline-start" />
                    Đóng chỉnh sửa
                  </>
                ) : (
                  <>
                    <Pencil aria-hidden="true" data-icon="inline-start" />
                    Chỉnh sửa hồ sơ
                  </>
                )}
              </Button>
            }
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {isEditing ? (
            <Card>
              <CardHeader>
                <CardTitle>Cập nhật thông tin hồ sơ</CardTitle>
                <CardDescription>
                  Thay đổi tên hiển thị (1–100 ký tự) hoặc URL ảnh đại diện (tối đa 500 ký tự).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  noValidate
                  className="flex flex-col gap-4"
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing && e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  onSubmit={(e) => void handleSaveProfile(e)}
                >
                  {editError ? (
                    <div
                      role="alert"
                      className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                    >
                      {editError}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start">
                    <div className="flex items-center gap-3 sm:col-span-12">
                      {canShowLivePreviewImg ? (
                        <img
                          data-testid="avatar-live-preview"
                          src={debouncedPreviewUrl}
                          alt={displayNameDraft.trim() || profile.displayName}
                          width={56}
                          height={56}
                          decoding="async"
                          onError={() => setPreviewAvatarFailed(true)}
                          className="size-14 shrink-0 rounded-full border border-border-muted object-cover"
                        />
                      ) : (
                        <div
                          data-testid="avatar-live-preview-fallback"
                          className="size-14 shrink-0 overflow-hidden rounded-full border border-border-subtle bg-surface"
                        >
                          <IllustratedAvatar className="size-full" />
                        </div>
                      )}
                      <div className="text-xs text-ink-muted">
                        <div className="font-medium text-ink-secondary">Xem trước ảnh đại diện</div>
                        {previewAvatarFailed && trimmedAvatarDraft ? (
                          <div className="text-warning">
                            Không tải được ảnh từ URL này — hiển thị ảnh minh họa thay thế.
                          </div>
                        ) : (
                          <div>Dùng ảnh minh họa tự động nếu để trống hoặc ảnh lỗi.</div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 sm:col-span-5">
                      <Label htmlFor={displayNameId}>Tên hiển thị</Label>
                      <Input
                        ref={displayNameRef}
                        id={displayNameId}
                        name="displayName"
                        value={displayNameDraft}
                        onChange={(e) => setDisplayNameDraft(e.target.value)}
                        maxLength={120}
                        disabled={saving}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 sm:col-span-7">
                      <Label htmlFor={avatarUrlId}>Avatar URL</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          ref={avatarUrlRef}
                          id={avatarUrlId}
                          name="avatarUrl"
                          value={avatarUrlDraft}
                          onChange={(e) => setAvatarUrlDraft(e.target.value)}
                          placeholder="https://..."
                          disabled={saving}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={saving || trimmedAvatarDraft.length === 0}
                          onClick={() => setAvatarUrlDraft('')}
                          aria-label="Xóa ảnh đại diện"
                        >
                          <Trash2 aria-hidden="true" data-icon="inline-start" />
                          Xóa ảnh
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={saving}
                      onClick={() => setIsEditing(false)}
                    >
                      Hủy
                    </Button>
                    <Button type="submit" size="sm" disabled={saving || !isDirty}>
                      {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <ProfileActivityHeatmapCard eloHistory={eloItems} recentMatches={recentMatches} />

          <Card>
            <CardHeader>
              <CardTitle>Biểu đồ biến động ELO</CardTitle>
              <CardDescription>Theo dõi diễn biến điểm xếp hạng qua các trận gần nhất</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <EloSparkline items={eloItems} currentElo={profile.eloRating} />

              {eloItems.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <Table caption="Lịch sử biến động ELO">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Trận</TableHead>
                        <TableHead className="text-right">Trước → Sau</TableHead>
                        <TableHead className="text-right">Delta</TableHead>
                        <TableHead className="text-right">Thời gian</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {eloItems.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                            #{entry.matchId}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs ca-tabular tabular-nums">
                            {entry.eloBefore} → {entry.eloAfter}
                          </TableCell>
                          <TableCell
                            className={
                              entry.eloDelta >= 0
                                ? 'text-right font-mono text-xs font-semibold ca-tabular tabular-nums text-success'
                                : 'text-right font-mono text-xs font-semibold ca-tabular tabular-nums text-danger'
                            }
                          >
                            {entry.eloDelta > 0 ? `+${entry.eloDelta}` : entry.eloDelta}
                          </TableCell>
                          <TableCell className="text-right text-xs text-ink-muted">
                            {formatShortDateTime(entry.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {eloPageData && eloPageData.totalPages > 1 ? (
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-ink-muted ca-tabular tabular-nums">
                        Trang {eloPage + 1} / {eloPageData.totalPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={eloPage === 0 || eloLoading}
                          onClick={() => void handleChangeEloPage(eloPage - 1)}
                        >
                          <ChevronLeft aria-hidden="true" data-icon="inline-start" />
                          Trang trước
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={eloPage + 1 >= eloPageData.totalPages || eloLoading}
                          onClick={() => void handleChangeEloPage(eloPage + 1)}
                        >
                          Trang sau
                          <ChevronRight aria-hidden="true" data-icon="inline-end" />
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <MatchHistorySection matches={recentMatches} />
        </div>
      </div>
    </div>
  );
}
