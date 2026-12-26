// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as imports from '@/features/content/api/ai-imports';
import * as api from '@/features/content/api/generations';
import * as tests from '@/features/content/api/tests';
import { MyTests } from '@/features/content/components/my-tests';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/my/tests',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/features/content/api/ai-imports');
vi.mock('@/features/content/api/generations');
vi.mock('@/features/content/api/tests');

const { generate: t, skill, part } = messages.content;
const screen = setup();
const reviewer = { permissions: ['content:write', 'content:review'] };

const running = (changes: Partial<api.Generation> = {}): api.Generation => ({
    id: 'g-1',
    examCode: 'VSTEP',
    partCode: 'READING_PASSAGE_1',
    topic: 'Đồng hồ',
    level: 'B2',
    status: 'RUNNING',
    step: null,
    stepsDone: 0,
    stepsTotal: 0,
    error: null,
    testId: null,
    createdAt: '2026-12-26T03:00:00Z',
    ...changes,
});
const overview = (changes: Partial<api.GenerationOverview> = {}) =>
    vi.mocked(api.getGenerations).mockResolvedValue({
        enabled: true,
        left: 9,
        quota: 10,
        latest: null,
        ...changes,
    });

beforeEach(() => {
    vi.resetAllMocks();
    overview();
    vi.mocked(imports.getAiImports).mockResolvedValue({
        enabled: true,
        access: null,
        latest: null,
    });
    vi.mocked(tests.listTests).mockResolvedValue({
        data: [],
        meta: { total: 1 },
    });
    vi.mocked(api.getSamples).mockResolvedValue(
        ['Một', 'Hai', 'Ba'].map((title, i) => ({
            id: `s-${i}`,
            title,
            sourceType: 'BOOK',
        })),
    );
    vi.mocked(api.estimateGeneration).mockResolvedValue({
        expected: 0.07,
        most: 0.4,
    });
    vi.mocked(api.startGeneration).mockResolvedValue(running());
    vi.mocked(api.getGeneration).mockResolvedValue(running());
});
afterEach(() => vi.useRealTimers());

async function open() {
    await screen.render(<MyTests />, reviewer);
    await click(t.open);
}
const topic = () =>
    document.querySelector<HTMLInputElement>('form input:not([type])')!;
const boxes = () => [
    ...document.querySelectorAll<HTMLButtonElement>('[role=checkbox]'),
];

it('is not there for anybody but reviewers', async () => {
    await screen.render(<MyTests />);
    expect(button(messages.content.import.open)).toBeDefined();
    expect(button(t.open)).toBeUndefined();
    expect(api.getGenerations).not.toHaveBeenCalled();
});

it('shows the estimate before anything starts, then sends the choices', async () => {
    await open();
    expect(text()).toContain('còn 9 trên 10 lượt');
    expect(text()).toMatch(/Ước tính khoảng 0,07\sUS\$, nhiều nhất 0,40\sUS\$/);
    expect(api.startGeneration).not.toHaveBeenCalled();

    await click(t.start);
    expect(text()).toContain(t.topicWrong);
    expect(document.activeElement).toBe(topic());
    expect(api.startGeneration).not.toHaveBeenCalled();

    await click('IELTS');
    await click('C1');
    await write(topic(), '  Lịch sử đồng hồ ');
    await click(boxes()[0]);
    await click(boxes()[2]);
    // Two at most.
    expect(boxes().map((box) => box.disabled)).toEqual([false, false, true]);
    expect(api.estimateGeneration).toHaveBeenLastCalledWith(
        expect.objectContaining({ sampleIds: ['s-0', 's-2'] }),
    );
    await click(t.start);
    expect(vi.mocked(api.startGeneration).mock.calls[0][0]).toEqual({
        examCode: 'IELTS',
        partCode: 'READING_PASSAGE_1',
        topic: 'Lịch sử đồng hồ',
        level: 'C1',
        sampleIds: ['s-0', 's-2'],
    });
    expect(text()).toContain(t.state.RUNNING);
    expect(text()).toContain(t.step.waiting);
});

it('forgets the samples when another part is chosen', async () => {
    await open();
    await click(boxes()[0]);
    await click(skill.WRITING);
    expect(api.getSamples).toHaveBeenLastCalledWith({
        examCode: 'VSTEP',
        partCode: 'WRITING_TASK_1',
        title: '',
    });
    expect(boxes().some((box) => box.ariaChecked === 'true')).toBe(false);
    expect(text()).toContain(part.TASK.replace('{number}', '1'));
});

it('counts the pieces that the voices have read', async () => {
    const latest = running({
        partCode: 'LISTENING_PART_1',
        step: 'SPEAKING',
        stepsDone: 4,
        stepsTotal: 16,
    });
    overview({ latest });
    vi.mocked(api.getGeneration).mockResolvedValue(latest);
    await screen.render(<MyTests />, reviewer);
    expect(text()).toContain('xong 4 trên 16 đoạn');
});

it('has every part of the exam to choose from', async () => {
    await open();
    await click(skill.LISTENING);
    expect(api.getSamples).toHaveBeenLastCalledWith(
        expect.objectContaining({ partCode: 'LISTENING_PART_1' }),
    );
});

it('still lets somebody start when the price is unknown', async () => {
    vi.mocked(api.estimateGeneration).mockRejectedValue(new Error('down'));
    await open();
    expect(text()).toContain(t.costUnknown);
    expect(button(t.start)).toBeDefined();
});

it('follows the work to the draft, without asking the server again after it', async () => {
    overview({ latest: running({ step: 'WRITING', stepsTotal: 3 }) });
    vi.useFakeTimers();
    await screen.render(<MyTests />, reviewer);
    expect(text()).toContain('Đồng hồ');
    vi.mocked(api.getGeneration).mockResolvedValue(
        running({ status: 'COMPLETED', testId: 't-9' }),
    );
    const lists = vi.mocked(tests.listTests).mock.calls.length;
    await act(async () => vi.advanceTimersByTimeAsync(3100));
    await settle();
    expect(text()).toContain(t.state.COMPLETED);
    expect(button(t.openDraft)!.getAttribute('href')).toBe('/my/tests/t-9');
    expect(vi.mocked(tests.listTests).mock.calls.length).toBeGreaterThan(lists);
    await click(t.another);
    expect(text()).not.toContain(t.state.COMPLETED);
});

it('says why it failed, and a retry takes a use', async () => {
    overview({ latest: running({ status: 'FAILED', error: 'BROKE_RULES' }) });
    vi.mocked(api.retryGeneration).mockRejectedValueOnce(
        new ApiError(409, 'GENERATIONS_USED_UP'),
    );
    await screen.render(<MyTests />, reviewer);
    expect(text()).toContain(t.failure.BROKE_RULES);
    await click(t.again);
    expect(text()).toContain(messages.errors.GENERATIONS_USED_UP);
    vi.mocked(api.retryGeneration).mockResolvedValue(running());
    await click(t.again);
    expect(text()).toContain(t.state.RUNNING);
});

it.each([
    [{ left: 0 }, 'Hôm nay bạn đã dùng hết 10 lượt'],
    [{ enabled: false }, t.off],
])('has no form with %o', async (changes, title) => {
    overview(changes);
    await open();
    expect(text()).toContain(title);
    expect(document.querySelector('form')).toBeNull();
});

it('counts nothing for administrators', async () => {
    overview({ left: null });
    await open();
    expect(text()).toContain(t.unlimited);
    expect(document.querySelector('form')).not.toBeNull();
});
