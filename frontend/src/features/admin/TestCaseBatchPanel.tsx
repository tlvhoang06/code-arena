import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import type { AddTestCasesResponse, SampleTestCase } from '@/core/types/api';
import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from '@/shared/ui';
import { addProblemTestCases } from './adminApi';
import { parseApiError } from './adminHelpers';
import { type TestCaseDraftRow, validateTestCaseBatch } from './problemFormSchema';

export interface TestCaseBatchPanelProps {
  problemId: number;
  sampleTestCases: SampleTestCase[];
  maxOrderIndex?: number;
  canEdit?: boolean;
  onUploaded?: (response: AddTestCasesResponse) => void;
}

function makeDraftRow(nextIndex: number): TestCaseDraftRow {
  return {
    key: `tc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    orderIndex: String(nextIndex),
    inputData: '',
    expectedOutput: '',
    isSample: nextIndex === 1,
    points: '10',
  };
}

function getNextOrderIndex(
  rows: TestCaseDraftRow[],
  sampleTestCases: SampleTestCase[],
  highestKnownOrder: number
): number {
  const existingMax = sampleTestCases.reduce((max, tc) => Math.max(max, tc.orderIndex), 0);
  const draftMax = rows.reduce((max, row) => {
    const parsed = Number(row.orderIndex);
    return Number.isInteger(parsed) && parsed > max ? parsed : max;
  }, 0);
  return Math.max(existingMax, draftMax, highestKnownOrder) + 1;
}

/**
 * Batch test-case builder and sample test viewer for Problem Setters.
 */
export function TestCaseBatchPanel({
  problemId,
  sampleTestCases,
  maxOrderIndex = 0,
  canEdit = true,
  onUploaded,
}: TestCaseBatchPanelProps) {
  const maxUploadedOrderRef = useRef(0);
  const [rows, setRows] = useState<TestCaseDraftRow[]>(() => [
    makeDraftRow(getNextOrderIndex([], sampleTestCases, maxOrderIndex)),
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AddTestCasesResponse | null>(null);

  const handleAddRow = () => {
    setFormError(null);
    setRows((prev) => [
      ...prev,
      makeDraftRow(
        getNextOrderIndex(
          prev,
          sampleTestCases,
          Math.max(maxUploadedOrderRef.current, maxOrderIndex)
        )
      ),
    ]);
  };

  const handleRemoveRow = (key: string) => {
    setFormError(null);
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
  };

  const updateRow = <K extends keyof TestCaseDraftRow>(
    key: string,
    field: K,
    value: TestCaseDraftRow[K]
  ) => {
    setFormError(null);
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  };

  const handleUploadBatch = async () => {
    const validation = validateTestCaseBatch(rows);
    if (!validation.payload) {
      setFormError(validation.error);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const response = await addProblemTestCases(problemId, {
        testCases: validation.payload,
      });
      setLastResult(response);
      toast.success(`Đã thêm ${response.addedCount} test case mới vào bài #${problemId}.`);
      const maxUploadedOrder = validation.payload.reduce(
        (max, tc) => Math.max(max, tc.orderIndex),
        0
      );
      maxUploadedOrderRef.current = Math.max(maxUploadedOrderRef.current, maxUploadedOrder);
      setRows([
        makeDraftRow(
          getNextOrderIndex(
            [],
            sampleTestCases,
            Math.max(maxUploadedOrderRef.current, maxOrderIndex)
          )
        ),
      ]);
      onUploaded?.(response);
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể upload batch test case.');
      if (parsed.status === 409) {
        setFormError(
          `Xung đột thứ tự test case (409): ${parsed.message}. Hãy tăng orderIndex để không trùng test đã tồn tại.`
        );
      } else {
        setFormError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Existing sample test cases returned by GET /api/problems/:id */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-border-subtle pb-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Test mẫu công khai trên đề
            </h2>
            <p className="text-xs text-ink-muted">
              Các test gắn cờ <code className="font-mono text-ink-secondary">isSample = true</code>{' '}
              sẽ hiển thị trực tiếp cho thí sinh khi làm bài.
            </p>
          </div>
          <Badge tone="info" mono>
            {sampleTestCases.length} sample
          </Badge>
        </div>

        {sampleTestCases.length === 0 ? (
          <div className="rounded-md border border-dashed border-border-muted bg-subtle px-4 py-4 text-xs text-ink-muted">
            Chưa có test case mẫu nào được gắn cờ công khai.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle rounded-md border border-border-subtle bg-surface">
            {sampleTestCases.map((tc) => (
              <div key={tc.id} className="grid grid-cols-1 gap-3 p-3 md:grid-cols-2">
                <div className="md:col-span-2 flex items-center justify-between text-xs text-ink-muted">
                  <span className="font-mono font-medium text-ink-secondary ca-tabular">
                    Sample #{tc.orderIndex}
                  </span>
                  <span className="font-mono ca-tabular">ID {tc.id}</span>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Input
                  </span>
                  <pre className="max-h-28 overflow-auto rounded-sm border border-border-subtle bg-elevated p-2 font-mono text-xs text-ink-primary">
                    {tc.inputData || '(rỗng)'}
                  </pre>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Expected Output
                  </span>
                  <pre className="max-h-28 overflow-auto rounded-sm border border-border-subtle bg-elevated p-2 font-mono text-xs text-ink-primary">
                    {tc.expectedOutput}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Batch upload builder */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Upload batch test case mới
            </h2>
            <p className="text-xs text-ink-muted">
              Hỗ trợ thêm nhiều test cùng lúc qua{' '}
              <code className="font-mono text-ink-secondary">POST /api/problems/{problemId}/testcases</code>.
              Mỗi <code className="font-mono text-ink-secondary">orderIndex</code> phải duy nhất trên toàn bộ bài.
            </p>
          </div>
          {canEdit ? (
            <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
              <Plus className="size-3.5" aria-hidden="true" />
              Thêm dòng test
            </Button>
          ) : null}
        </div>

        {lastResult ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              Đã thêm{' '}
              <strong className="font-mono ca-tabular">{lastResult.addedCount}</strong> test case
              vào bài #{lastResult.problemId}.
            </span>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/35 bg-danger/10 px-3 py-2.5 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="divide-y divide-border-subtle rounded-md border border-border-subtle bg-surface">
          {rows.map((row, idx) => {
            const orderId = `tc-order-${row.key}`;
            const pointsId = `tc-points-${row.key}`;
            const inputId = `tc-input-${row.key}`;
            const outputId = `tc-output-${row.key}`;
            const scopeId = `tc-scope-${row.key}`;

            return (
              <div key={row.key} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-24">
                      <Label htmlFor={orderId} className="mb-1.5 block text-xs">
                        Order Index
                      </Label>
                      <Input
                        id={orderId}
                        type="number"
                        min={1}
                        className="font-mono ca-tabular"
                        value={row.orderIndex}
                        disabled={!canEdit || submitting}
                        onChange={(e) => updateRow(row.key, 'orderIndex', e.target.value)}
                      />
                    </div>

                    <div className="w-40">
                      <Label htmlFor={scopeId} className="mb-1.5 block text-xs">
                        Chế độ hiển thị
                      </Label>
                      <Select
                        value={row.isSample ? 'sample' : 'hidden'}
                        disabled={!canEdit || submitting}
                        onValueChange={(value) =>
                          updateRow(row.key, 'isSample', value === 'sample')
                        }
                      >
                        <SelectTrigger id={scopeId} aria-label={`Chế độ test #${idx + 1}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sample">Sample (Công khai)</SelectItem>
                          <SelectItem value="hidden">Hidden (Chấm ẩn)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="w-24">
                      <Label htmlFor={pointsId} className="mb-1.5 block text-xs">
                        Điểm (Points)
                      </Label>
                      <Input
                        id={pointsId}
                        type="number"
                        min={0}
                        className="font-mono ca-tabular"
                        value={row.points}
                        disabled={!canEdit || submitting}
                        onChange={(e) => updateRow(row.key, 'points', e.target.value)}
                      />
                    </div>
                  </div>

                  {canEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xóa dòng test #${idx + 1}`}
                      disabled={rows.length === 1 || submitting}
                      onClick={() => handleRemoveRow(row.key)}
                    >
                      <Trash2 className="size-4 text-ink-muted" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <Label htmlFor={inputId} className="mb-1.5 block text-xs">
                      Input (stdin)
                    </Label>
                    <Textarea
                      id={inputId}
                      rows={3}
                      className="font-mono text-xs"
                      placeholder="Ví dụ: 2 7 11 15&#10;9"
                      value={row.inputData}
                      disabled={!canEdit || submitting}
                      onChange={(e) => updateRow(row.key, 'inputData', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor={outputId} className="mb-1.5 block text-xs">
                      Expected Output *
                    </Label>
                    <Textarea
                      id={outputId}
                      rows={3}
                      className="font-mono text-xs"
                      placeholder="Ví dụ: 0 1"
                      value={row.expectedOutput}
                      disabled={!canEdit || submitting}
                      onChange={(e) => updateRow(row.key, 'expectedOutput', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {canEdit ? (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              isLoading={submitting}
              onClick={handleUploadBatch}
            >
              <Upload className="size-4" aria-hidden="true" />
              Upload batch ({rows.length} test)
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
