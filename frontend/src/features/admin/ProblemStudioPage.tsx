import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FileCode2,
  Save,
  Send,
} from 'lucide-react';
import { useAuth } from '@/core/auth';
import type {
  AddTestCasesResponse,
  ProblemDetail,
  ProblemDifficulty,
} from '@/core/types/api';
import { PageHeader } from '@/shared/layouts';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from '@/shared/ui';
import {
  createProblem,
  fetchProblemDetail,
  submitProblemForReview,
  updateProblem,
  updateProblemStatus,
} from './adminApi';
import { parseApiError } from './adminHelpers';
import {
  DIFFICULTY_META,
  INITIAL_PROBLEM_FORM,
  type ProblemFormErrors,
  type ProblemFormValues,
  STATUS_META,
  slugifyTitle,
  validateProblemForm,
} from './problemFormSchema';
import { TestCaseBatchPanel } from './TestCaseBatchPanel';

function detailToFormValues(detail: ProblemDetail): ProblemFormValues {
  return {
    slug: detail.slug,
    title: detail.title,
    description: detail.description,
    inputFormat: detail.inputFormat ?? '',
    outputFormat: detail.outputFormat ?? '',
    constraintsText: detail.constraintsText ?? '',
    sampleInput: detail.sampleInput ?? '',
    sampleOutput: detail.sampleOutput ?? '',
    editorial: detail.editorial ?? '',
    difficulty: detail.difficulty,
    eloDifficulty: String(detail.eloDifficulty),
    tags: detail.tags ?? '',
    timeLimitMs: String(detail.timeLimitMs),
    memoryLimitMb: String(detail.memoryLimitMb),
  };
}

/**
 * Problem authoring & test-case studio supporting `/setter/new` and `/setter/:problemId`.
 */
export function ProblemStudioPage() {
  const { problemId: problemIdParam } = useParams<{ problemId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const parsedProblemId =
    problemIdParam !== undefined && /^\d+$/.test(problemIdParam)
      ? Number(problemIdParam)
      : null;
  const isEditMode = parsedProblemId !== null;
  const hasInvalidIdParam = problemIdParam !== undefined && parsedProblemId === null;
  const activeProblemIdRef = useRef<number | null>(parsedProblemId);
  activeProblemIdRef.current = parsedProblemId;

  const [values, setValues] = useState<ProblemFormValues>(INITIAL_PROBLEM_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [editorialDirty, setEditorialDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ProblemFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const [detail, setDetail] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [confirmReviewOpen, setConfirmReviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('statement');
  const [uploadedCasesInSession, setUploadedCasesInSession] = useState<number>(0);

  const loadProblem = useCallback(async () => {
    if (parsedProblemId === null) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchProblemDetail(parsedProblemId);
      if (activeProblemIdRef.current !== parsedProblemId) {
        return;
      }
      setDetail(data);
      setValues(detailToFormValues(data));
      setEditorialDirty(false);
      setSlugTouched(true);
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể tải chi tiết bài toán.');
      setLoadError(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [parsedProblemId]);

  useEffect(() => {
    const state = location.state as {
      createdDetail?: ProblemDetail;
      preservedEditorial?: string;
    } | null;

    if (isEditMode && parsedProblemId !== null) {
      if (state?.createdDetail && state.createdDetail.id === parsedProblemId) {
        setDetail(state.createdDetail);
        setValues({
          ...detailToFormValues(state.createdDetail),
          editorial: state.preservedEditorial ?? '',
        });
        setEditorialDirty(false);
        setSlugTouched(true);
        setLoadError(null);
        setLoading(false);
        return;
      }
      void loadProblem();
    } else {
      setDetail(null);
      setValues(INITIAL_PROBLEM_FORM);
      setSlugTouched(false);
      setEditorialDirty(false);
      setFieldErrors({});
      setServerError(null);
      setUploadedCasesInSession(0);
      setLoading(false);
    }
  }, [isEditMode, loadProblem, location.state, parsedProblemId]);

  const setField = <K extends keyof ProblemFormValues>(
    field: K,
    value: ProblemFormValues[K]
  ) => {
    setServerError(null);
    if (field === 'editorial') {
      setEditorialDirty(true);
    }
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });

    setValues((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'title' && !isEditMode && !slugTouched) {
        next.slug = slugifyTitle(String(value));
      }
      return next;
    });
  };

  const handleSaveProblem = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const validation = validateProblemForm(values, {
      omitEditorial: isEditMode && !editorialDirty,
    });
    if (!validation.payload) {
      setFieldErrors(validation.errors);
      setActiveTab('statement');
      setServerError('Vui lòng kiểm tra các trường nhập liệu đang báo lỗi.');
      return;
    }

    setSaving(true);
    setServerError(null);
    try {
      if (isEditMode && parsedProblemId !== null) {
        const updated = await updateProblem(parsedProblemId, validation.payload);
        setDetail((prev) => ({
          ...updated,
          sampleTestCases: updated.sampleTestCases ?? prev?.sampleTestCases,
        }));
        setEditorialDirty(false);
        toast.success(`Đã cập nhật bài "${updated.title}".`);
      } else {
        const created = await createProblem(validation.payload);
        setDetail(created);
        toast.success(`Đã tạo bản nháp "${created.title}" (${created.status}).`);
        navigate(`/setter/${created.id}`, {
          replace: true,
          state: { createdDetail: created, preservedEditorial: values.editorial },
        });
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể lưu đề bài.');
      if (parsed.status === 409) {
        setFieldErrors((prev) => ({
          ...prev,
          slug: 'Slug này đã tồn tại trên hệ thống (409). Hãy chọn slug khác.',
        }));
        setActiveTab('statement');
      }
      setServerError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSubmitReview = async () => {
    if (!detail) {
      return;
    }
    setSubmittingReview(true);
    setServerError(null);
    try {
      const res =
        user?.role === 'ADMIN'
          ? await updateProblemStatus(detail.id, 'PENDING_REVIEW')
          : await submitProblemForReview(detail.id);
      setDetail((prev) => (prev ? { ...prev, status: res.status } : prev));
      setConfirmReviewOpen(false);
      toast.success('Đã gửi đề bài lên hàng đợi kiểm duyệt của Admin.');
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể gửi duyệt đề bài.');
      setConfirmReviewOpen(false);
      if (parsed.status === 409) {
        setServerError(
          'Không thể gửi duyệt (409): Đề bài cần có ít nhất 1 test case hợp lệ và đang ở trạng thái DRAFT.'
        );
        setActiveTab('testcases');
      } else {
        setServerError(parsed.message);
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const refreshProblemSamples = useCallback(async (problemId: number) => {
    try {
      const latest = await fetchProblemDetail(problemId);
      if (activeProblemIdRef.current !== problemId) {
        return;
      }
      setDetail((prev) =>
        prev && prev.id === problemId
          ? {
              ...prev,
              sampleTestCases: latest.sampleTestCases,
              testCaseCount: latest.testCaseCount,
              maxOrderIndex: latest.maxOrderIndex,
              status: latest.status,
              updatedAt: latest.updatedAt,
            }
          : latest
      );
    } catch {
      // Non-fatal: batch upload already succeeded; avoid wiping in-progress form edits.
    }
  }, []);

  const handleTestCasesUploaded = (response: AddTestCasesResponse) => {
    setUploadedCasesInSession((prev) => prev + response.addedCount);
    if (parsedProblemId !== null) {
      void refreshProblemSamples(parsedProblemId);
    }
  };

  const sampleCases = useMemo(() => detail?.sampleTestCases ?? [], [detail]);

  const checklist = useMemo(() => {
    const hasIdentity = Boolean(values.slug.trim() && values.title.trim());
    const hasStatement = Boolean(values.description.trim());
    const hasSampleIo = Boolean(values.sampleInput.trim() && values.sampleOutput.trim());
    const knownCases = Math.max(
      detail?.testCaseCount ?? 0,
      uploadedCasesInSession + sampleCases.length
    );
    return [
      { label: 'Slug & tiêu đề hợp lệ', ok: hasIdentity },
      { label: 'Nội dung đề bài & giới hạn', ok: hasStatement },
      { label: 'Ví dụ Sample I/O cho đề', ok: hasSampleIo },
      {
        label:
          detail?.testCaseCount !== undefined
            ? `Đã có ${knownCases} test case (${sampleCases.length} sample)`
            : uploadedCasesInSession > 0
              ? `Đã nạp thêm ${uploadedCasesInSession} test trong phiên`
              : detail
                ? `${sampleCases.length} sample test hiển thị`
                : 'Lưu DRAFT trước khi nạp test',
        ok: knownCases > 0,
      },
    ];
  }, [
    detail,
    sampleCases.length,
    uploadedCasesInSession,
    values.description,
    values.sampleInput,
    values.sampleOutput,
    values.slug,
    values.title,
  ]);

  if (hasInvalidIdParam) {
    return (
      <ErrorState
        title="Mã bài toán không hợp lệ"
        message={`Tham số "${problemIdParam}" không phải ID số hợp lệ.`}
        onRetry={() => navigate('/setter')}
      />
    );
  }

  if (loading) {
    return <LoadingState variant="skeleton" rows={6} label="Đang tải dữ liệu đề bài..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        title="Không tải được chi tiết bài toán"
        message={loadError}
        onRetry={() => void loadProblem()}
      />
    );
  }

  const currentStatus = detail?.status ?? 'DRAFT';
  const statusMeta = STATUS_META[currentStatus];
  const diffMeta = DIFFICULTY_META[values.difficulty];
  const canSubmitReview = Boolean(
    detail && detail.status === 'DRAFT' && user && detail.authorId === user.id
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={isEditMode ? detail?.title || 'Chỉnh sửa đề bài' : 'Tạo đề bài mới'}
        description={
          isEditMode
            ? `Chỉnh sửa metadata, bổ sung batch test case và gửi duyệt bài #${parsedProblemId}.`
            : 'Khởi tạo đề bài ở trạng thái DRAFT, sau đó bổ sung bộ test case ẩn/hiện.'
        }
        breadcrumbs={[
          { label: 'Setter', to: '/setter' },
          { label: isEditMode ? detail?.slug || `#${parsedProblemId}` : 'Tạo bài mới' },
        ]}
        actions={
          <>
            <Badge tone={statusMeta.tone} mono>
              {statusMeta.label}
            </Badge>
            <Button variant="outline" size="sm" asChild>
              <Link to="/setter">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Danh sách
              </Link>
            </Button>
            {canSubmitReview ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmReviewOpen(true)}
              >
                <Send className="size-4" aria-hidden="true" />
                Gửi duyệt
              </Button>
            ) : null}
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={saving}
              onClick={() => void handleSaveProblem()}
            >
              <Save className="size-4" aria-hidden="true" />
              {isEditMode ? 'Lưu thay đổi' : 'Lưu bản nháp'}
            </Button>
          </>
        }
      />

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Editorial Studio */}
        <div className="lg:col-span-8">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="statement">Đề bài & Giới hạn</TabsTrigger>
              <TabsTrigger value="testcases">
                Bộ Test Case
                {sampleCases.length ? (
                  <span className="ml-1.5 font-mono text-[11px] text-ink-muted ca-tabular">
                    ({sampleCases.length})
                  </span>
                ) : null}
              </TabsTrigger>
              <TabsTrigger value="editorial">Editorial & Gợi ý</TabsTrigger>
            </TabsList>

            <TabsContent value="statement">
              <form
                onSubmit={(e) => void handleSaveProblem(e)}
                className="flex flex-col gap-5 rounded-md border border-border-subtle bg-surface p-5"
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="problem-title" className="mb-1.5 block">
                      Tiêu đề bài toán *
                    </Label>
                    <Input
                      id="problem-title"
                      placeholder="Ví dụ: Hai tổng (Two Sum)"
                      value={values.title}
                      error={fieldErrors.title}
                      onChange={(e) => setField('title', e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="problem-slug" className="mb-1.5 block">
                      Slug định danh *
                    </Label>
                    <Input
                      id="problem-slug"
                      className="font-mono text-xs"
                      placeholder="vi-du-two-sum"
                      value={values.slug}
                      error={fieldErrors.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setField('slug', e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* Spec & Resource Constraints Row */}
                <div className="grid grid-cols-2 gap-4 border-y border-border-subtle py-4 md:grid-cols-4">
                  <div>
                    <Label htmlFor="problem-difficulty" className="mb-1.5 block text-xs">
                      Độ khó
                    </Label>
                    <Select
                      value={values.difficulty}
                      onValueChange={(val) => setField('difficulty', val as ProblemDifficulty)}
                    >
                      <SelectTrigger id="problem-difficulty">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="EASY">EASY</SelectItem>
                        <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                        <SelectItem value="HARD">HARD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="problem-elo" className="mb-1.5 block text-xs">
                      ELO (400–3500)
                    </Label>
                    <Input
                      id="problem-elo"
                      type="number"
                      min={400}
                      max={3500}
                      className="font-mono ca-tabular"
                      value={values.eloDifficulty}
                      error={fieldErrors.eloDifficulty}
                      onChange={(e) => setField('eloDifficulty', e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="problem-time" className="mb-1.5 block text-xs">
                      Time Limit (ms)
                    </Label>
                    <Input
                      id="problem-time"
                      type="number"
                      min={100}
                      max={10000}
                      className="font-mono ca-tabular"
                      value={values.timeLimitMs}
                      error={fieldErrors.timeLimitMs}
                      onChange={(e) => setField('timeLimitMs', e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="problem-memory" className="mb-1.5 block text-xs">
                      Memory (MB, ≤ 256)
                    </Label>
                    <Input
                      id="problem-memory"
                      type="number"
                      min={16}
                      max={256}
                      className="font-mono ca-tabular"
                      value={values.memoryLimitMb}
                      error={fieldErrors.memoryLimitMb}
                      onChange={(e) => setField('memoryLimitMb', e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="problem-tags" className="mb-1.5 block">
                    Tags (CSV chữ thường)
                  </Label>
                  <Input
                    id="problem-tags"
                    className="font-mono text-xs"
                    placeholder="array,hash-table,two-pointers"
                    value={values.tags}
                    error={fieldErrors.tags}
                    onChange={(e) => setField('tags', e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="problem-description" className="mb-1.5 block">
                    Mô tả đề bài (Markdown) *
                  </Label>
                  <Textarea
                    id="problem-description"
                    rows={7}
                    placeholder="Trình bày yêu cầu bài toán rõ ràng, không dùng HTML thô..."
                    value={values.description}
                    error={fieldErrors.description}
                    onChange={(e) => setField('description', e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="problem-input-format" className="mb-1.5 block">
                      Định dạng Input
                    </Label>
                    <Textarea
                      id="problem-input-format"
                      rows={3}
                      placeholder="Dòng đầu chứa số nguyên N..."
                      value={values.inputFormat}
                      onChange={(e) => setField('inputFormat', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="problem-output-format" className="mb-1.5 block">
                      Định dạng Output
                    </Label>
                    <Textarea
                      id="problem-output-format"
                      rows={3}
                      placeholder="In ra một số nguyên duy nhất..."
                      value={values.outputFormat}
                      onChange={(e) => setField('outputFormat', e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="problem-constraints" className="mb-1.5 block">
                    Ràng buộc (Constraints)
                  </Label>
                  <Textarea
                    id="problem-constraints"
                    rows={2}
                    className="font-mono text-xs"
                    placeholder="1 <= N <= 10^5, -10^9 <= a[i] <= 10^9"
                    value={values.constraintsText}
                    onChange={(e) => setField('constraintsText', e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="problem-sample-in" className="mb-1.5 block">
                      Sample Input hiển thị đề
                    </Label>
                    <Textarea
                      id="problem-sample-in"
                      rows={3}
                      className="font-mono text-xs"
                      value={values.sampleInput}
                      onChange={(e) => setField('sampleInput', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="problem-sample-out" className="mb-1.5 block">
                      Sample Output hiển thị đề
                    </Label>
                    <Textarea
                      id="problem-sample-out"
                      rows={3}
                      className="font-mono text-xs"
                      value={values.sampleOutput}
                      onChange={(e) => setField('sampleOutput', e.target.value)}
                    />
                  </div>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="testcases">
              <div className="rounded-md border border-border-subtle bg-surface p-5">
                {isEditMode && detail ? (
                  <TestCaseBatchPanel
                    problemId={detail.id}
                    sampleTestCases={sampleCases}
                    maxOrderIndex={detail.maxOrderIndex}
                    onUploaded={handleTestCasesUploaded}
                  />
                ) : (
                  <div className="flex flex-col items-start gap-3 py-4">
                    <div className="inline-flex items-center gap-2 text-sm font-medium text-ink-primary">
                      <FileCode2 className="size-4 text-info" aria-hidden="true" />
                      Lưu bản nháp trước khi thêm Test Case
                    </div>
                    <p className="text-xs text-ink-muted">
                      Backend yêu cầu có <code className="font-mono">problemId</code> trước khi gọi{' '}
                      <code className="font-mono">POST /api/problems/:id/testcases</code>. Hãy lưu
                      bản nháp ở tab Đề bài để mở khóa khu vực này.
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={saving}
                      onClick={() => void handleSaveProblem()}
                    >
                      Lưu bản nháp ngay
                    </Button>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="editorial">
              <div className="flex flex-col gap-3 rounded-md border border-border-subtle bg-surface p-5">
                <Label htmlFor="problem-editorial">
                  Lời giải chi tiết (Editorial Markdown)
                </Label>
                <p className="text-xs text-ink-muted">
                  Tài liệu hướng dẫn thuật toán và độ phức tạp để tham khảo sau khi hoàn tất bài.
                </p>
                {isEditMode && !editorialDirty && detail?.editorial == null ? (
                  <p className="rounded-sm border border-border-subtle bg-subtle px-3 py-2 text-xs text-ink-secondary">
                    Chưa có editorial (hoặc không chỉnh ô này): lần lưu tiếp theo sẽ giữ nguyên dữ
                    liệu editorial hiện có trong database.
                  </p>
                ) : null}
                <Textarea
                  id="problem-editorial"
                  rows={10}
                  placeholder="Phân tích ý tưởng, độ phức tạp thời gian O(...) và bộ nhớ O(...)..."
                  value={values.editorial}
                  onChange={(e) => setField('editorial', e.target.value)}
                />
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Editorial Spec & Readiness Rail */}
        <aside className="lg:col-span-4">
          <div className="flex flex-col divide-y divide-border-subtle rounded-md border border-border-subtle bg-surface">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Thông số bài toán
                </span>
                <Badge tone={diffMeta.tone} mono>
                  {diffMeta.label}
                </Badge>
              </div>

              <dl className="mt-3 grid grid-cols-3 divide-x divide-border-subtle border border-border-subtle bg-subtle text-center">
                <div className="px-2 py-2.5">
                  <dt className="text-[11px] text-ink-muted">ELO</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-ink-primary ca-tabular">
                    {values.eloDifficulty || '—'}
                  </dd>
                </div>
                <div className="px-2 py-2.5">
                  <dt className="text-[11px] text-ink-muted">TIME</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-ink-primary ca-tabular">
                    {values.timeLimitMs || '—'}ms
                  </dd>
                </div>
                <div className="px-2 py-2.5">
                  <dt className="text-[11px] text-ink-muted">MEM</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-ink-primary ca-tabular">
                    {values.memoryLimitMb || '—'}MB
                  </dd>
                </div>
              </dl>
            </div>

            <div className="p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Checklist gửi duyệt
              </h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2 text-xs">
                    <span
                      className={
                        item.ok
                          ? 'inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-success/15 text-success'
                          : 'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-border-muted text-ink-muted'
                      }
                    >
                      {item.ok ? <Check className="size-3" aria-hidden="true" /> : null}
                    </span>
                    <span className={item.ok ? 'text-ink-primary' : 'text-ink-muted'}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {isEditMode && detail ? (
              <div className="flex flex-col gap-2 p-4 text-xs text-ink-muted">
                <div className="flex items-center justify-between">
                  <span>Author ID</span>
                  <span className="font-mono text-ink-secondary ca-tabular">
                    #{detail.authorId}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Test hiển thị</span>
                  <span className="font-mono text-ink-secondary ca-tabular">
                    {sampleCases.length}
                  </span>
                </div>
                {detail.status !== 'DRAFT' ? (
                  <p className="mt-1 rounded-sm border border-border-subtle bg-subtle p-2 text-xs text-ink-secondary">
                    Bài đang ở trạng thái <strong className="font-mono">{detail.status}</strong>. Chỉ
                    bài <code className="font-mono">DRAFT</code> mới gửi duyệt được.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Confirmation Dialog for submit-review */}
      <Dialog open={confirmReviewOpen} onOpenChange={setConfirmReviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi đề bài lên hàng đợi kiểm duyệt?</DialogTitle>
            <DialogDescription>
              Đề bài <strong className="text-ink-primary">{detail?.title}</strong> sẽ chuyển từ{' '}
              <code className="font-mono">DRAFT</code> sang{' '}
              <code className="font-mono">PENDING_REVIEW</code> để Admin xem xét trước khi phát
              hành.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingReview}
              onClick={() => setConfirmReviewOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={submittingReview}
              onClick={() => void handleConfirmSubmitReview()}
            >
              Xác nhận gửi duyệt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
