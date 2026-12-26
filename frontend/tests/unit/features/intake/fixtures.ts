import type {
    Finding,
    PackageItem,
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
    content: { contentId: 'test-1', title: 'Đề số 1', state: 'DRAFT' },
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
