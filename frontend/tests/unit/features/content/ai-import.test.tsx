// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/ai-imports';
import * as tests from '@/features/content/api/tests';
import { ImportTestDialog } from '@/features/content/components/import-test-dialog';
import { MyTests } from '@/features/content/components/my-tests';
import * as photos from '@/features/content/utils/shrink-photo';
import { apiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import * as storage from '@/lib/api/storage';
import messages from '../../../../messages/vi.json';
import {
    attach,
    button,
    click,
    settle,
    setup,
    text,
    write,
} from '../../render';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/my/tests',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/features/content/api/ai-imports');
vi.mock('@/features/content/api/tests');
vi.mock('@/lib/api/storage');

const { import: copy, read: t } = messages.content;
const screen = setup();

// A date of another year is written with the year.
const nextYear = new Date().getFullYear() + 1;

const running = (changes: Partial<api.AiImport> = {}): api.AiImport => ({
    id: 'i-1',
    examCode: 'VSTEP',
    title: 'Đề số 3',
    status: 'EXTRACTING',
    step: 'COPYING',
    stepsDone: 1,
    stepsTotal: 3,
    error: null,
    errorFile: null,
    testId: null,
    createdAt: '2026-12-26T03:00:00Z',
    ...changes,
});
const overview = (
    latest: api.AiImport | null = null,
    changes: Partial<api.AiImportOverview> = {},
) =>
    vi.mocked(api.getAiImports).mockResolvedValue({
        enabled: true,
        access: {
            feature: 'AI_TEST_IMPORT',
            status: 'AVAILABLE',
            quota: 4,
            used: 1,
            bonus: 0,
            resetsAt: null,
        },
        latest,
        ...changes,
    });
const plan = (status = 'AVAILABLE', quota = 4, used = 1) =>
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
            data: {
                features: [
                    {
                        feature: 'AI_TEST_IMPORT',
                        status,
                        quota,
                        used,
                        bonus: 0,
                        resetsAt: `${nextYear}-01-24T03:00:00Z`,
                    },
                ],
            },
        },
    });

beforeEach(() => {
    vi.clearAllMocks();
    overview();
    plan();
    vi.mocked(api.createSourceUpload).mockImplementation(async (type) => ({
        key: `tmp/${type}`,
        url: 'https://storage.test',
        fields: {},
        expiresAt: '',
    }));
    vi.mocked(api.startAiImport).mockResolvedValue(running({ step: null }));
    vi.mocked(api.getAiImport).mockResolvedValue(running());
});
afterEach(() => vi.useRealTimers());

async function open() {
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await click(copy.read);
}
const input = () =>
    document.querySelector<HTMLInputElement>('input[type=file]')!;
const pdf = (name = 'De_so_3.pdf', size = 4) =>
    new File(['x'.repeat(size)], name, { type: 'application/pdf' });

it('says what it costs and that the other ways are free', async () => {
    await open();
    expect(text()).toContain(
        `bạn còn 3 trên 4 lượt, làm mới ngày 24/01/${nextYear}`,
    );
    expect(text()).toContain(t.free);
});

it('sends the files with their roles and pages, then shows the progress', async () => {
    await open();
    await attach(input(), pdf());
    await attach(input(), pdf('Dap an.pdf'));
    const pages =
        document.querySelectorAll<HTMLInputElement>('input[type=number]');
    expect(pages).toHaveLength(4);
    await write(pages[0], '3');
    await write(pages[1], '2');
    await click(t.start);
    expect(text()).toContain(t.wrong.range);
    expect(api.startAiImport).not.toHaveBeenCalled();

    await write(pages[1], '9');
    await click(t.start);
    expect(vi.mocked(api.startAiImport).mock.calls[0][0]).toMatchObject({
        examCode: 'VSTEP',
        title: 'De so 3',
        sourceType: 'BOOK',
        files: [
            {
                uploadKey: 'tmp/application/pdf',
                role: 'TEST',
                name: 'De_so_3.pdf',
                fromPage: 3,
                toPage: 9,
            },
            { role: 'ANSWERS', name: 'Dap an.pdf' },
        ],
    });
    expect(storage.sendToStorage).toHaveBeenCalledTimes(2);
    await settle();
    expect(text()).toContain(t.state.EXTRACTING);
    expect(text()).toContain('Chép từng phần, xong 1 trên 3.');
});

it('refuses files it cannot read before anything is sent', async () => {
    await open();
    await attach(input(), pdf('cu.doc'));
    expect(text()).toContain(t.refusal.type);
    const large = pdf('lon.pdf');
    Object.defineProperty(large, 'size', { value: 20 * 2 ** 20 + 1 });
    await attach(input(), large);
    expect(text()).toContain(t.refusal.size);
    await click(t.start);
    expect(api.createSourceUpload).not.toHaveBeenCalled();
});

it('makes photos smaller first and sorts them by name', async () => {
    const small = vi
        .spyOn(photos, 'shrinkPhoto')
        .mockImplementation(async ({ name }) => {
            if (name === 'hong.png') throw new Error();
            return new File(['small'], name, { type: 'image/jpeg' });
        });
    await open();
    const photo = (name: string) => new File(['x'.repeat(99)], name);
    await attach(input(), photo('trang 10.png'), photo('trang 9.JPG'));
    await attach(input(), photo('hong.png'));
    expect(text()).toContain(t.refusal.type);
    await click(t.start);
    expect(small).toHaveBeenCalledTimes(3);
    expect(vi.mocked(api.startAiImport).mock.calls[0][0].files).toMatchObject([
        { name: 'trang 9.JPG', uploadKey: 'tmp/image/jpeg' },
        { name: 'trang 10.png', uploadKey: 'tmp/image/jpeg' },
    ]);
    expect(vi.mocked(storage.sendToStorage).mock.calls[0][1].size).toBe(5);
});

it('names the test after its file, not after the answers', async () => {
    await open();
    await attach(input(), pdf('answers.pdf'), pdf('De_so_3.pdf'));
    await click(t.start);
    expect(vi.mocked(api.startAiImport).mock.calls[0][0].title).toBe('De so 3');
});

it('says how many pictures AI has read', async () => {
    overview(running({ step: 'TRANSCRIBING', stepsDone: 4, stepsTotal: 9 }));
    vi.mocked(api.getAiImport).mockResolvedValue(
        running({ step: 'TRANSCRIBING', stepsDone: 4, stepsTotal: 9 }),
    );
    await open();
    expect(text()).toContain('xong 4 trên 9 trang');
});

it('takes pasted text without a file', async () => {
    await open();
    await click(t.fromText);
    const [body, answers] = document.querySelectorAll('textarea');
    await write(body, 'READING PASSAGE 1');
    await write(answers, '1 A');
    await click(t.start);
    // It needs a name first.
    expect(text()).toContain(messages.content.validation.title);
    await write(document.querySelector('input:not([type=file])')!, 'Bài đọc');
    await click(t.start);
    expect(vi.mocked(api.startAiImport).mock.calls[0][0]).toMatchObject({
        title: 'Bài đọc',
        text: 'READING PASSAGE 1',
        answers: '1 A',
        files: [],
    });
});

it.each([
    ['CLAIM_REQUIRED', 0, 0, t.claimTitle],
    ['LOCKED', 0, 0, t.lockedTitle],
    ['EXHAUSTED', 4, 4, 'Bạn đã dùng hết 4 lượt'],
])('says why the plan reads nothing: %s', async (status, quota, used, why) => {
    plan(status, quota, used);
    await open();
    expect(text()).toContain(why);
    expect(text()).toContain('không tốn lượt');
    expect(button(t.start)).toBeUndefined();
});

it('counts nothing for administrators and says when it is off', async () => {
    overview(null, { access: null });
    await open();
    expect(text()).toContain(t.unlimited);
    expect(apiClient.get).not.toHaveBeenCalled();
});

it('shows that no AI is there', async () => {
    overview(null, { enabled: false });
    await open();
    expect(text()).toContain(t.off);
    expect(button(t.start)).toBeUndefined();
});

it('says why it was not started and keeps what was typed', async () => {
    vi.mocked(api.startAiImport).mockRejectedValue(
        new ApiError(409, 'AI_BUDGET_SPENT'),
    );
    await open();
    await attach(input(), pdf());
    await click(t.start);
    expect(text()).toContain(messages.errors.AI_BUDGET_SPENT);
    expect(text()).toContain('De_so_3.pdf');
});

it('goes on after a reload and leads to the draft', async () => {
    vi.mocked(tests.listTests).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    overview(running());
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await screen.render(<MyTests />);
    expect(text()).toContain(t.state.EXTRACTING);
    const lists = vi.mocked(tests.listTests).mock.calls.length;
    vi.mocked(api.getAiImport).mockResolvedValue(
        running({ status: 'COMPLETED', testId: 't-9' }),
    );
    await act(async () => vi.advanceTimersByTimeAsync(3100));
    await settle();
    expect(text()).toContain(t.state.COMPLETED);
    expect(document.querySelector('a[href="/my/tests/t-9"]')!.textContent).toBe(
        t.open,
    );
    expect(vi.mocked(tests.listTests).mock.calls.length).toBeGreaterThan(lists);
});

it('offers another try only when it may help', async () => {
    overview(running({ status: 'FAILED', error: 'AI_FAILED' }));
    vi.mocked(api.retryAiImport).mockResolvedValue(running({ id: 'i-2' }));
    await open();
    expect(text()).toContain(t.returned);
    await click(t.again);
    expect(vi.mocked(api.retryAiImport).mock.calls[0][0]).toBe('i-1');
    await settle();
    expect(text()).toContain(t.state.EXTRACTING);
});

it('names the file that is to blame and takes another one', async () => {
    overview(
        running({
            status: 'FAILED',
            error: 'FILE_LOCKED',
            errorFile: 'khoa.pdf',
        }),
    );
    vi.mocked(api.deleteAiImport).mockResolvedValue({} as never);
    await open();
    expect(text()).toContain('“khoa.pdf” có mật khẩu');
    expect(button(t.again)).toBeUndefined();
    await click(t.forget);
    await settle();
    expect(button(t.start)).toBeDefined();
});
