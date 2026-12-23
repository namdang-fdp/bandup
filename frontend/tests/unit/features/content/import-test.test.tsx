// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { ImportTestDialog } from '@/features/content/components/import-test-dialog';
import { skeleton } from '@/features/content/utils/exam-structure';
import messages from '../../../../messages/vi.json';
import { attach, click, setup, text } from './render';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');

const { import: copy, toast: toasts } = messages.content;
const screen = setup();
beforeEach(() => vi.clearAllMocks());

const sample = () =>
    skeleton({
        examCode: 'VSTEP',
        kind: 'PART',
        partCode: 'READING_PASSAGE_1',
        title: 'Bài đọc',
        sourceType: 'BOOK',
    });
const input = () =>
    document.querySelector<HTMLInputElement>('input[type=file]')!;
const json = (content: unknown) =>
    new File([JSON.stringify(content)], 'de.json', {
        type: 'application/json',
    });

it('names what is wrong and sends nothing', async () => {
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await attach(input(), new File(['{'], 'de.json'));
    expect(text()).toContain(copy.json);

    const large = json(sample());
    Object.defineProperty(large, 'size', { value: 5 * 2 ** 20 + 1 });
    await attach(input(), large);
    expect(text()).toContain(copy.size);
    expect(text()).not.toContain(copy.json);

    await attach(input(), json({ ...sample(), examCode: 'TOEFL' }));
    expect(text()).toContain(`examCode: ${copy.reason.value}`);
    expect(api.importTest).not.toHaveBeenCalled();
});

it('reads the same file again once it is fixed', async () => {
    vi.mocked(api.importTest).mockResolvedValue({
        created: true,
        test: { id: 't-1' },
    } as never);
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await attach(input(), json({}));
    // Browsers fire no change event unless the value was emptied.
    expect(input().value).toBe('');
    await attach(input(), json(sample()));
    expect(router.push).toHaveBeenCalledWith('/my/tests/t-1');
    expect(toast.success).toHaveBeenCalledWith(
        toasts.imported.title,
        toasts.imported.text,
    );
});

it('opens the test an earlier import created', async () => {
    vi.mocked(api.importTest).mockResolvedValue({
        created: false,
        test: { id: 't-old' },
    } as never);
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await attach(input(), json(sample()));
    expect(router.push).toHaveBeenCalledWith('/my/tests/t-old');
    expect(toast.success).toHaveBeenCalledWith(
        toasts.importedBefore.title,
        toasts.importedBefore.text,
    );
});
