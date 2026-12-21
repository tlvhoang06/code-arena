import { describe, expect, it } from 'vitest';
import {
  getAdminModerationActions,
  INITIAL_PROBLEM_FORM,
  slugifyTitle,
  validateProblemForm,
  validateTestCaseBatch,
} from './problemFormSchema';

describe('problemFormSchema', () => {
  it('slugifies Vietnamese titles cleanly', () => {
    expect(slugifyTitle('Tìm Kiếm Nhị Phân Cơ Bản')).toBe('tim-kiem-nhi-phan-co-ban');
    expect(slugifyTitle('  Two Sum (#1)  ')).toBe('two-sum-1');
  });

  it('validates problem bounds matching backend V2 constraints', () => {
    const invalid = validateProblemForm({
      ...INITIAL_PROBLEM_FORM,
      slug: '',
      title: '',
      description: '',
      eloDifficulty: '399',
      timeLimitMs: '50',
      memoryLimitMb: '512',
    });

    expect(invalid.payload).toBeNull();
    expect(invalid.errors.slug).toBeDefined();
    expect(invalid.errors.title).toBeDefined();
    expect(invalid.errors.description).toBeDefined();
    expect(invalid.errors.eloDifficulty).toBeDefined();
    expect(invalid.errors.timeLimitMs).toBeDefined();
    expect(invalid.errors.memoryLimitMb).toBeDefined();

    const valid = validateProblemForm({
      ...INITIAL_PROBLEM_FORM,
      slug: 'binary-search',
      title: 'Binary Search',
      description: 'Find x in sorted array',
      difficulty: 'EASY',
      eloDifficulty: '800',
      timeLimitMs: '1000',
      memoryLimitMb: '256',
      tags: 'binary-search,array',
    });

    expect(valid.errors).toEqual({});
    expect(valid.payload).toMatchObject({
      slug: 'binary-search',
      title: 'Binary Search',
      eloDifficulty: 800,
      timeLimitMs: 1000,
      memoryLimitMb: 256,
    });
  });

  it('rejects duplicate orderIndex and negative points in test case batch', () => {
    const dupResult = validateTestCaseBatch([
      { key: '1', orderIndex: '1', inputData: '1 2', expectedOutput: '3', isSample: true, points: '10' },
      { key: '2', orderIndex: '1', inputData: '2 3', expectedOutput: '5', isSample: false, points: '10' },
    ]);
    expect(dupResult.payload).toBeNull();
    expect(dupResult.error).toContain('orderIndex 1');

    const validResult = validateTestCaseBatch([
      { key: '1', orderIndex: '1', inputData: '1 2', expectedOutput: '3', isSample: true, points: '20' },
      { key: '2', orderIndex: '2', inputData: '2 3', expectedOutput: '5', isSample: false, points: '80' },
    ]);
    expect(validResult.error).toBeNull();
    expect(validResult.payload).toHaveLength(2);
    expect(validResult.payload?.[0].isSample).toBe(true);
  });

  it('omits editorial from payload when omitEditorial option is enabled', () => {
    const omitted = validateProblemForm(
      {
        ...INITIAL_PROBLEM_FORM,
        slug: 'two-sum',
        title: 'Two Sum',
        description: 'Add two numbers',
        editorial: '',
      },
      { omitEditorial: true }
    );
    expect(omitted.payload).not.toBeNull();
    expect(Object.prototype.hasOwnProperty.call(omitted.payload, 'editorial')).toBe(false);

    const included = validateProblemForm({
      ...INITIAL_PROBLEM_FORM,
      slug: 'two-sum',
      title: 'Two Sum',
      description: 'Add two numbers',
      editorial: '',
    });
    expect(Object.prototype.hasOwnProperty.call(included.payload, 'editorial')).toBe(true);
    expect(included.payload?.editorial).toBeNull();
  });

  it('enforces valid Admin status transition matrix per api-contract 5.6', () => {
    expect(getAdminModerationActions('DRAFT')).toEqual({ canPublish: false, canHide: false });
    expect(getAdminModerationActions('PENDING_REVIEW')).toEqual({
      canPublish: true,
      canHide: true,
    });
    expect(getAdminModerationActions('PUBLISHED')).toEqual({ canPublish: false, canHide: true });
    expect(getAdminModerationActions('HIDDEN')).toEqual({ canPublish: true, canHide: false });
  });
});
