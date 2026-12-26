// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { ImportTestDialog } from '@/features/content/components/import-test-dialog';
import { skeleton } from '@/lib/exam/exam-structure';
import messages from '../../../../messages/vi.json';
import { attach, button, click, setup, text, write } from '../../render';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');

const { import: copy, paste, toast: toasts } = messages.content;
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
    await click(copy.file);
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
    await click(copy.file);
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
    await click(copy.file);
    await attach(input(), json(sample()));
    expect(router.push).toHaveBeenCalledWith('/my/tests/t-old');
    expect(toast.success).toHaveBeenCalledWith(
        toasts.importedBefore.title,
        toasts.importedBefore.text,
    );
});

const answer = () => document.querySelector('textarea')!;
const imported = () => vi.mocked(api.importTest).mock.lastCall![0];

it('copies a prompt for the chosen part, and makes a draft of the answer', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    vi.mocked(api.importTest).mockResolvedValue({
        created: true,
        test: { id: 't-1' },
    } as never);
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await click('IELTS');
    await click(messages.content.new.parts.SKILL.title);
    expect(text()).toContain(paste.others);
    await click(paste.copy);
    expect(text()).toContain(paste.copied);
    const prompt = writeText.mock.lastCall![0];
    expect(prompt).toContain('READING_PASSAGE_1 of IELTS');
    expect(prompt).toContain('"kind": "SKILL"');
    // Another part needs another prompt.
    await click('VSTEP');
    expect(text()).not.toContain(paste.copied);

    expect(button(paste.create)!.hasAttribute('disabled')).toBe(true);
    await write(answer(), prompt);
    await click(paste.create);
    expect(text()).toContain(paste.refusal.prompt);
    await write(answer(), 'Sure!\n```json\n{"examCode": "VSTEP", "sect');
    expect(text()).not.toContain(paste.refusal.prompt);
    await click(paste.create);
    expect(text()).toContain(paste.refusal.cut);
    await write(answer(), JSON.stringify({ ...sample(), kind: 'HALF' }));
    await click(paste.create);
    expect(text()).toContain(`kind: ${copy.reason.value}`);
    expect(api.importTest).not.toHaveBeenCalled();

    const one = { ...sample(), kind: 'SKILL' };
    await write(
        answer(),
        `Here it is:\n\`\`\`json\n${JSON.stringify(one)}\n\`\`\``,
    );
    await click(paste.create);
    expect(router.push).toHaveBeenCalledWith('/my/tests/t-1');
    expect(imported()!.sections!.map((s) => s.partCode)).toEqual([
        'READING_PASSAGE_1',
        'READING_PASSAGE_2',
        'READING_PASSAGE_3',
        'READING_PASSAGE_4',
    ]);
});

it('shows the prompt when the browser does not let it be copied', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    await screen.render(<ImportTestDialog />);
    await click(copy.open);
    await click(paste.copy);
    expect(text()).toContain(paste.blocked);
    expect(answer().value).toContain('READING_PASSAGE_1 of VSTEP');
});
