import type {
  ProblemDifficulty,
  ProblemStatus,
  TestCaseInput,
  UpsertProblemRequest,
} from '@/core/types/api';

export interface ProblemFormValues {
  slug: string;
  title: string;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraintsText: string;
  sampleInput: string;
  sampleOutput: string;
  editorial: string;
  difficulty: ProblemDifficulty;
  eloDifficulty: string;
  tags: string;
  timeLimitMs: string;
  memoryLimitMb: string;
}

export type ProblemFormErrors = Partial<Record<keyof ProblemFormValues, string>>;

export interface TestCaseDraftRow {
  key: string;
  orderIndex: string;
  inputData: string;
  expectedOutput: string;
  isSample: boolean;
  points: string;
}

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

export const STATUS_META: Record<ProblemStatus, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: 'DRAFT', tone: 'neutral' },
  PENDING_REVIEW: { label: 'PENDING_REVIEW', tone: 'warning' },
  PUBLISHED: { label: 'PUBLISHED', tone: 'success' },
  HIDDEN: { label: 'HIDDEN', tone: 'danger' },
};

export const DIFFICULTY_META: Record<ProblemDifficulty, { label: string; tone: BadgeTone }> = {
  EASY: { label: 'EASY', tone: 'success' },
  MEDIUM: { label: 'MEDIUM', tone: 'warning' },
  HARD: { label: 'HARD', tone: 'danger' },
};

export const INITIAL_PROBLEM_FORM: ProblemFormValues = {
  slug: '',
  title: '',
  description: '',
  inputFormat: '',
  outputFormat: '',
  constraintsText: '',
  sampleInput: '',
  sampleOutput: '',
  editorial: '',
  difficulty: 'EASY',
  eloDifficulty: '1200',
  tags: '',
  timeLimitMs: '1000',
  memoryLimitMb: '256',
};

export function slugifyTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export interface AdminModerationActions {
  canPublish: boolean;
  canHide: boolean;
}

/**
 * Allowed Admin moderation transitions per docs/api-contract.md §5.6.
 * `DRAFT` cannot transition directly to `PUBLISHED` or `HIDDEN`.
 */
export function getAdminModerationActions(status: ProblemStatus): AdminModerationActions {
  switch (status) {
    case 'PENDING_REVIEW':
      return { canPublish: true, canHide: true };
    case 'PUBLISHED':
      return { canPublish: false, canHide: true };
    case 'HIDDEN':
      return { canPublish: true, canHide: false };
    case 'DRAFT':
    default:
      return { canPublish: false, canHide: false };
  }
}

export interface ValidateProblemFormOptions {
  /** Omit `editorial` from payload when editing an existing problem without modifying editorial. */
  omitEditorial?: boolean;
}

export function validateProblemForm(
  values: ProblemFormValues,
  options: ValidateProblemFormOptions = {}
): {
  errors: ProblemFormErrors;
  payload: UpsertProblemRequest | null;
} {
  const errors: ProblemFormErrors = {};

  const slug = values.slug.trim();
  if (!slug || slug.length > 120) {
    errors.slug = 'Slug bắt buộc (1–120 ký tự).';
  }

  const title = values.title.trim();
  if (!title || title.length > 200) {
    errors.title = 'Tiêu đề bắt buộc (1–200 ký tự).';
  }

  if (!values.description.trim()) {
    errors.description = 'Nội dung đề bài không được để trống.';
  }

  const elo = Number(values.eloDifficulty);
  if (!Number.isInteger(elo) || elo < 400 || elo > 3500) {
    errors.eloDifficulty = 'ELO phải là số nguyên từ 400 đến 3500.';
  }

  const timeLimit = Number(values.timeLimitMs);
  if (!Number.isInteger(timeLimit) || timeLimit < 100 || timeLimit > 10000) {
    errors.timeLimitMs = 'Giới hạn thời gian phải từ 100 đến 10000 ms.';
  }

  const memoryLimit = Number(values.memoryLimitMb);
  if (!Number.isInteger(memoryLimit) || memoryLimit < 16 || memoryLimit > 256) {
    errors.memoryLimitMb = 'Bộ nhớ phải từ 16 đến 256 MB.';
  }

  const tags = values.tags.trim();
  if (tags.length > 255) {
    errors.tags = 'Tags tối đa 255 ký tự.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors, payload: null };
  }

  return {
    errors: {},
    payload: {
      slug,
      title,
      description: values.description,
      inputFormat: values.inputFormat.trim() || null,
      outputFormat: values.outputFormat.trim() || null,
      constraintsText: values.constraintsText.trim() || null,
      sampleInput: values.sampleInput || null,
      sampleOutput: values.sampleOutput || null,
      ...(options.omitEditorial ? {} : { editorial: values.editorial.trim() || null }),
      difficulty: values.difficulty,
      eloDifficulty: elo,
      tags,
      timeLimitMs: timeLimit,
      memoryLimitMb: memoryLimit,
    },
  };
}

export function validateTestCaseBatch(rows: TestCaseDraftRow[]): {
  error: string | null;
  payload: TestCaseInput[] | null;
} {
  if (rows.length === 0) {
    return { error: 'Cần ít nhất 1 test case để upload.', payload: null };
  }

  const seenOrderIndexes = new Set<number>();
  const normalized: TestCaseInput[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const orderIndex = Number(row.orderIndex);
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      return {
        error: `Dòng #${i + 1}: orderIndex phải là số nguyên >= 1.`,
        payload: null,
      };
    }
    if (seenOrderIndexes.has(orderIndex)) {
      return {
        error: `Trùng orderIndex ${orderIndex} ngay trong batch hiện tại.`,
        payload: null,
      };
    }
    seenOrderIndexes.add(orderIndex);

    const points = row.points.trim() === '' ? 10 : Number(row.points);
    if (!Number.isInteger(points) || points < 0) {
      return {
        error: `Dòng #${i + 1}: points phải là số nguyên >= 0.`,
        payload: null,
      };
    }

    if (row.expectedOutput === '') {
      return {
        error: `Dòng #${i + 1}: expectedOutput không được để trống.`,
        payload: null,
      };
    }

    normalized.push({
      orderIndex,
      inputData: row.inputData,
      expectedOutput: row.expectedOutput,
      isSample: row.isSample,
      points,
    });
  }

  return { error: null, payload: normalized };
}
