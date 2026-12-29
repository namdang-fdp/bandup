import type {
    Finding,
    PackageItem,
    ReviewItem,
    ReviewPackage,
    SentPackage,
} from '@/features/intake/api/packages';

export const finding = (changes: Partial<Finding> = {}): Finding => ({
    blocking: false,
    code: 'ANSWER',
    part: null,
    group: null,
    question: null,
    text: null,
    contentId: null,
    ...changes,
});

export const item = (changes: Partial<PackageItem> = {}): PackageItem => ({
    id: 'i-1',
    ref: 'de-1.json',
    state: 'CREATED',
    findings: [],
    content: {
        contentId: 'test-1',
        title: 'Đề số 1',
        state: 'DRAFT',
        newVersion: null,
    },
    ...changes,
});

export const sent = (
    items: PackageItem[],
    changes: Partial<SentPackage> = {},
): SentPackage => ({
    id: 'p-1',
    type: 'TEST',
    title: 'Sách X',
    senderRef: 'x',
    source: null,
    submit: false,
    createdAt: '2026-12-26T03:00:00Z',
    processing: false,
    items,
    ...changes,
});

export const review = (
    items: ReviewItem[],
    changes: Partial<ReviewPackage> = {},
): ReviewPackage => ({
    id: 'p-1',
    type: 'TEST',
    title: 'Sách X',
    source: { kind: 'BOOK', name: 'Sách X, chương 1', url: null },
    senderName: 'An',
    tokenName: 'pipeline',
    createdAt: '2026-12-26T03:00:00Z',
    processing: false,
    own: false,
    mayPublish: true,
    mayRetract: true,
    solvable: true,
    samples: { needed: 0, read: 0 },
    items,
    action: null,
    ...changes,
});

/** Waits for a decision, and the machine noticed nothing. */
export const waiting = (
    number: number,
    changes: Partial<ReviewItem> = {},
): ReviewItem => ({
    id: `i-${number}`,
    ref: `de-${number}.json`,
    group: 'PASSED',
    edited: false,
    findings: [],
    revision: `s-${number}`,
    sample: false,
    read: false,
    solved: false,
    content: {
        contentId: `test-${number}`,
        title: `Đề số ${number}`,
        state: 'IN_REVIEW',
        newVersion: null,
    },
    ...changes,
});
